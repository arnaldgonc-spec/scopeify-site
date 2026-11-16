import { ConvexError, v } from "convex/values";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { companyForUser, requireUser } from "./companies";
import { ownedReport } from "./reports";
import { isUnlimited, LIVE_STATUSES, pickCurrent, subscriptionsForUser } from "./subscriptions";
import type { UserIdentity } from "convex/server";
import { isPlanId, PLANS } from "../lib/plans";
import { missingRequired } from "../lib/report/completeness";
import { photosWithUrls } from "./photos";

const MAX_PDF_BYTES = 50 * 1024 * 1024;

function monthStartUtc(now: number): number {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
}

// Reports first generated this calendar month (UTC), against the live plan's allowance (null = no live plan).
async function usageFor(ctx: QueryCtx, identity: UserIdentity) {
  const clerkUserId = identity.subject;
  const current = pickCurrent(await subscriptionsForUser(ctx, clerkUserId));
  const live = current && LIVE_STATUSES.has(current.status) && isPlanId(current.plan) ? current.plan : null;
  const used = await ctx.db
    .query("reports")
    .withIndex("by_user_and_firstGeneratedAt", (q) =>
      q.eq("clerkUserId", clerkUserId).gte("firstGeneratedAt", monthStartUtc(Date.now())),
    )
    .collect();
  if (isUnlimited(identity)) return { used: used.length, allowance: null, unlimited: true };
  return { used: used.length, allowance: live ? PLANS[live].reports : null, unlimited: false };
}

export const usage = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    return usageFor(ctx, identity);
  },
});

// Everything the renderer needs, ownership-checked. Image URLs come only from our own Convex storage.
export const renderData = query({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("reports", args.id);
    if (!id) throw new ConvexError("report_not_found");
    const report = await ownedReport(ctx, id);
    const company = await companyForUser(ctx, report.clerkUserId);
    if (!company) throw new ConvexError("profile_required");
    const logoUrl = company.logoStorageId ? await ctx.storage.getUrl(company.logoStorageId) : null;
    const pdfUrl =
      report.pdfStorageId && (report.generatedAt ?? 0) >= report.updatedAt ? await ctx.storage.getUrl(report.pdfStorageId) : null;
    const { photos, map } = await photosWithUrls(ctx, report._id);
    return { report, company, logoUrl, pdfUrl, photos, mapUrl: map?.url ?? null };
  },
});

// Called right before rendering. Atomically checks the plan and, on a report's first generation only,
// consumes one report from this month's allowance. Regenerating never counts again.
export const markGenerated = mutation({
  args: { id: v.id("reports") },
  handler: async (ctx, { id }) => {
    const report = await ownedReport(ctx, id);
    const missing = missingRequired(report);
    if (missing.length) throw new ConvexError(`incomplete:${missing.join("; ")}`);
    const identity = (await ctx.auth.getUserIdentity())!; // ownedReport already required sign-in
    const { used, allowance, unlimited } = await usageFor(ctx, identity);
    if (allowance === null && !unlimited) throw new ConvexError("no_subscription");
    if (report.firstGeneratedAt === undefined) {
      if (allowance !== null && used >= allowance) throw new ConvexError("limit_reached");
      await ctx.db.patch(report._id, { firstGeneratedAt: Date.now() });
    }
  },
});

export const generatePdfUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx);
    return ctx.storage.generateUploadUrl();
  },
});

// Stores the rendered PDF, replacing the previous one. Does not touch updatedAt, so the stored PDF
// stays "current" until the next edit.
export const savePdf = mutation({
  args: { id: v.id("reports"), storageId: v.id("_storage") },
  handler: async (ctx, { id, storageId }) => {
    const report = await ownedReport(ctx, id);
    if (report.firstGeneratedAt === undefined) throw new ConvexError("not_generated");
    const file = await ctx.db.system.get(storageId);
    if (!file || file.contentType !== "application/pdf" || file.size > MAX_PDF_BYTES) throw new ConvexError("invalid_pdf");
    if (report.pdfStorageId && report.pdfStorageId !== storageId) await ctx.storage.delete(report.pdfStorageId);
    await ctx.db.patch(report._id, { pdfStorageId: storageId, generatedAt: Date.now(), status: "generated" });
  },
});
