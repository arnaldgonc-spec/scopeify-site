import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { ownedReport } from "./reports";
import { requireUser } from "./companies";

const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // the browser resizes to ~2000 px first, so real uploads are far smaller
const MAX_PHOTOS = 150;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function reportPhotos(ctx: QueryCtx, reportId: Id<"reports">): Promise<Doc<"photos">[]> {
  return ctx.db
    .query("photos")
    .withIndex("by_report", (q) => q.eq("reportId", reportId))
    .collect();
}

// Photos (kind "photo", in order) and the roof map image, each with its storage URL.
export async function photosWithUrls(ctx: QueryCtx, reportId: Id<"reports">) {
  const rows = await reportPhotos(ctx, reportId);
  const withUrl = await Promise.all(rows.map(async (p) => ({ ...p, url: await ctx.storage.getUrl(p.storageId) })));
  return { photos: withUrl.filter((p) => p.kind === "photo"), map: withUrl.find((p) => p.kind === "map") ?? null };
}

async function ownedPhoto(ctx: MutationCtx, id: Id<"photos">): Promise<Doc<"photos">> {
  const clerkUserId = await requireUser(ctx);
  const photo = await ctx.db.get(id);
  if (!photo || photo.clerkUserId !== clerkUserId) throw new ConvexError("photo_not_found");
  return photo;
}

// A freshly uploaded image that nobody has claimed yet; anything else is rejected and nothing is kept.
async function claimUpload(ctx: MutationCtx, storageId: Id<"_storage">) {
  const file = await ctx.db.system.get(storageId);
  const claimed = await ctx.db
    .query("photos")
    .withIndex("by_storage", (q) => q.eq("storageId", storageId))
    .first();
  if (!file || claimed) throw new ConvexError("file_not_found");
  if (!file.contentType || !IMAGE_TYPES.has(file.contentType) || file.size > MAX_PHOTO_BYTES) {
    // ponytail: the rejected file is left for storage cleanup; deleting it here would be rolled back with the throw.
    throw new ConvexError("invalid_photo");
  }
}

export const list = query({
  args: { reportId: v.id("reports") },
  handler: async (ctx, { reportId }) => {
    await ownedReport(ctx, reportId);
    return photosWithUrls(ctx, reportId);
  },
});

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx);
    return ctx.storage.generateUploadUrl();
  },
});

export const add = mutation({
  args: { reportId: v.id("reports"), storageId: v.id("_storage") },
  handler: async (ctx, { reportId, storageId }) => {
    const report = await ownedReport(ctx, reportId);
    await claimUpload(ctx, storageId);
    const existing = (await reportPhotos(ctx, reportId)).filter((p) => p.kind === "photo");
    if (existing.length >= MAX_PHOTOS) throw new ConvexError("too_many_photos");
    const id = await ctx.db.insert("photos", {
      clerkUserId: report.clerkUserId,
      reportId,
      storageId,
      kind: "photo",
      location: "",
      subject: "",
      sortOrder: (existing[existing.length - 1]?.sortOrder ?? 0) + 1,
    });
    // The first photo becomes the cover until the user picks another.
    await ctx.db.patch(reportId, { ...(report.coverPhotoId ? {} : { coverPhotoId: id }), updatedAt: Date.now() });
    return id;
  },
});

export const update = mutation({
  args: {
    id: v.id("photos"),
    location: v.string(),
    subject: v.string(),
    defectId: v.optional(v.string()),
  },
  handler: async (ctx, { id, location, subject, defectId }) => {
    const photo = await ownedPhoto(ctx, id);
    await ctx.db.patch(id, { location, subject, defectId }); // undefined defectId clears it (Context)
    await ctx.db.patch(photo.reportId, { updatedAt: Date.now() });
  },
});

// Saves a new order for all of the report's photos (gives the photo numbers).
export const reorder = mutation({
  args: { reportId: v.id("reports"), ids: v.array(v.id("photos")) },
  handler: async (ctx, { reportId, ids }) => {
    await ownedReport(ctx, reportId);
    const photos = (await reportPhotos(ctx, reportId)).filter((p) => p.kind === "photo");
    if (ids.length !== photos.length || !photos.every((p) => ids.includes(p._id))) throw new ConvexError("invalid_order");
    await Promise.all(ids.map((id, i) => ctx.db.patch(id, { sortOrder: i + 1 })));
    await ctx.db.patch(reportId, { updatedAt: Date.now() });
  },
});

export const setCover = mutation({
  args: { id: v.id("photos") },
  handler: async (ctx, { id }) => {
    const photo = await ownedPhoto(ctx, id);
    await ctx.db.patch(photo.reportId, { coverPhotoId: id, updatedAt: Date.now() });
  },
});

export const remove = mutation({
  args: { id: v.id("photos") },
  handler: async (ctx, { id }) => {
    const photo = await ownedPhoto(ctx, id);
    const report = await ctx.db.get(photo.reportId);
    await ctx.storage.delete(photo.storageId);
    await ctx.db.delete(id);
    if (report) await ctx.db.patch(report._id, { ...(report.coverPhotoId === id ? { coverPhotoId: undefined } : {}), updatedAt: Date.now() });
  },
});

// The roof map image (one per report); replacing it deletes the old file.
export const setMapImage = mutation({
  args: { reportId: v.id("reports"), storageId: v.id("_storage") },
  handler: async (ctx, { reportId, storageId }) => {
    const report = await ownedReport(ctx, reportId);
    await claimUpload(ctx, storageId);
    const old = (await reportPhotos(ctx, reportId)).find((p) => p.kind === "map");
    if (old) {
      await ctx.storage.delete(old.storageId);
      await ctx.db.delete(old._id);
    }
    await ctx.db.insert("photos", { clerkUserId: report.clerkUserId, reportId, storageId, kind: "map", location: "", subject: "", sortOrder: 0 });
    await ctx.db.patch(reportId, { updatedAt: Date.now() });
  },
});

// Used when a report is deleted.
export async function deleteReportPhotos(ctx: MutationCtx, reportId: Id<"reports">) {
  for (const photo of await reportPhotos(ctx, reportId)) {
    await ctx.storage.delete(photo.storageId);
    await ctx.db.delete(photo._id);
  }
}
