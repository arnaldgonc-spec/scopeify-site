import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { companyProfile, type CompanyProfile } from "./schema";

const LOGO_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const MAX_NEXT_STEPS = 4;

export async function requireUser(ctx: QueryCtx | MutationCtx): Promise<string> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new ConvexError("not_signed_in");
  return identity.subject;
}

// Look up a company only by the caller's own user ID, so one user can never read another's profile.
export async function companyForUser(ctx: QueryCtx | MutationCtx, clerkUserId: string) {
  return ctx.db
    .query("companies")
    .withIndex("by_user", (q) => q.eq("clerkUserId", clerkUserId))
    .unique();
}

function validateProfile(profile: CompanyProfile) {
  if (!profile.name.trim()) throw new ConvexError("company_name_required");
  if (!profile.inspector.name.trim()) throw new ConvexError("inspector_name_required");
  const year = profile.inBusinessSince;
  if (year !== undefined && (!Number.isInteger(year) || year < 1800 || year > new Date().getUTCFullYear())) {
    throw new ConvexError("invalid_year");
  }
  if (profile.defaults.nextSteps.length > MAX_NEXT_STEPS) throw new ConvexError("too_many_next_steps");
  const { manufacturer, workmanship, leakResponse } = profile.defaults.warranty;
  for (const term of [manufacturer, workmanship, leakResponse]) {
    if (term.years !== undefined && (!Number.isInteger(term.years) || term.years < 0 || term.years > 100)) {
      throw new ConvexError("invalid_warranty_years");
    }
  }
}

// The signed-in user's company profile (with a logo URL), or null before onboarding.
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const company = await companyForUser(ctx, identity.subject);
    if (!company) return null;
    const logoUrl = company.logoStorageId ? await ctx.storage.getUrl(company.logoStorageId) : null;
    return { ...company, logoUrl };
  },
});

// Creates the profile on first save (onboarding), updates it afterwards.
export const save = mutation({
  args: companyProfile,
  handler: async (ctx, profile) => {
    const clerkUserId = await requireUser(ctx);
    validateProfile(profile);
    const existing = await companyForUser(ctx, clerkUserId);
    const updatedAt = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, { ...profile, updatedAt });
      return existing._id;
    }
    return ctx.db.insert("companies", { clerkUserId, ...profile, nextReportNumber: 1, updatedAt });
  },
});

export const generateLogoUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx);
    return ctx.storage.generateUploadUrl();
  },
});

// Attaches an uploaded file as the company logo, replacing (and deleting) any previous one.
export const setLogo = mutation({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, { storageId }) => {
    const clerkUserId = await requireUser(ctx);
    const company = await companyForUser(ctx, clerkUserId);
    if (!company) throw new ConvexError("profile_required");

    // Storage IDs are only ever shown to their owner, but refuse one already used by another company anyway.
    const claimedBy = await ctx.db
      .query("companies")
      .withIndex("by_logo", (q) => q.eq("logoStorageId", storageId))
      .first();
    if (claimedBy && claimedBy._id !== company._id) throw new ConvexError("file_not_found");

    const file = await ctx.db.system.get(storageId);
    if (!file) throw new ConvexError("file_not_found");
    // ponytail: a rejected upload is left orphaned (throwing rolls back any delete); the settings page checks
    // type and size before uploading, so only hand-crafted calls land here. Add a storage sweep if that changes.
    if (!file.contentType || !LOGO_TYPES.has(file.contentType) || file.size > MAX_LOGO_BYTES) {
      throw new ConvexError("invalid_logo");
    }

    if (company.logoStorageId && company.logoStorageId !== storageId) await ctx.storage.delete(company.logoStorageId);
    await ctx.db.patch(company._id, { logoStorageId: storageId, updatedAt: Date.now() });
  },
});

export const removeLogo = mutation({
  args: {},
  handler: async (ctx) => {
    const clerkUserId = await requireUser(ctx);
    const company = await companyForUser(ctx, clerkUserId);
    if (!company?.logoStorageId) return;
    await ctx.storage.delete(company.logoStorageId);
    await ctx.db.patch(company._id, { logoStorageId: undefined, updatedAt: Date.now() });
  },
});
