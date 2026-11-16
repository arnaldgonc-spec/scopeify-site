import { ConvexError, v, type Infer } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { companyForUser, requireUser } from "./companies";
import { reportEditable } from "./schema";
import { DEFAULT_FACTORS } from "../lib/starterDefaults";
import { prefillSections } from "../lib/report/prefill";
import { deleteReportPhotos } from "./photos";

const DEFAULT_VALID_DAYS = 30;
const MAX_VALID_DAYS = 365;
const editableObject = v.object(reportEditable);
type ReportPatch = Infer<typeof editableObject>;

// Loads a report only if the caller owns it. Missing and not-yours look the same, so IDs can't be probed.
export async function ownedReport(ctx: QueryCtx | MutationCtx, id: Id<"reports">): Promise<Doc<"reports">> {
  const clerkUserId = await requireUser(ctx);
  const report = await ctx.db.get(id);
  if (!report || report.clerkUserId !== clerkUserId) throw new ConvexError("report_not_found");
  return report;
}

const isCents = (n: number | undefined) => n === undefined || (Number.isInteger(n) && n >= 0);
const isPct = (n: number | undefined) => n === undefined || (Number.isInteger(n) && n >= 0 && n <= 100);
const MAX_ROWS = 200;

function validatePatch(patch: ReportPatch) {
  const { validDays, roof, rating, defects, lineItems, upgrades, options, paymentTerms, roofMap } = patch;
  if (validDays !== undefined && (!Number.isInteger(validDays) || validDays < 1 || validDays > MAX_VALID_DAYS)) {
    throw new ConvexError("invalid_valid_days");
  }
  if (roof?.areaSqft !== undefined && !(roof.areaSqft >= 0)) throw new ConvexError("invalid_area");
  for (const factor of rating?.factors ?? []) {
    if (!Number.isInteger(factor.weightPct) || factor.weightPct < 0 || factor.weightPct > 100) {
      throw new ConvexError("invalid_weight");
    }
    if (factor.score !== undefined && !(factor.score >= 0 && factor.score <= 10)) throw new ConvexError("invalid_score");
  }
  const lists = [defects, lineItems, upgrades, options, patch.assessment, patch.customReferences, roofMap?.markers];
  if (lists.some((list) => (list?.length ?? 0) > MAX_ROWS)) throw new ConvexError("too_many_rows");
  const amounts = [
    ...(defects ?? []).map((d) => d.indicativeCostCents),
    ...(lineItems ?? []).map((l) => l.amountCents),
    ...(upgrades ?? []).map((u) => u.amountCents),
    ...(options ?? []).map((o) => o.indicativeCostCents),
  ];
  if (!amounts.every(isCents)) throw new ConvexError("invalid_amount");
  if (paymentTerms && ![paymentTerms.depositPct, paymentTerms.progressPct, paymentTerms.finalPct].every(isPct)) {
    throw new ConvexError("invalid_percent");
  }
  if (roofMap?.markers.some((m) => !(m.x >= 0 && m.x <= 100 && m.y >= 0 && m.y <= 100))) throw new ConvexError("invalid_marker");
}

// Takes the next SCO-YYYY-#### number from the company's counter.
async function nextReportNumber(ctx: MutationCtx, company: Doc<"companies">): Promise<string> {
  const n = company.nextReportNumber;
  await ctx.db.patch(company._id, { nextReportNumber: n + 1 });
  return `SCO-${new Date().getUTCFullYear()}-${String(n).padStart(4, "0")}`;
}

async function requireCompany(ctx: MutationCtx, clerkUserId: string) {
  const company = await companyForUser(ctx, clerkUserId);
  if (!company) throw new ConvexError("profile_required");
  return company;
}

// The signed-in user's reports for the dashboard, most recently edited first.
export const list = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const reports = await ctx.db
      .query("reports")
      .withIndex("by_user", (q) => q.eq("clerkUserId", identity.subject))
      .collect();
    return reports
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((r) => ({
        _id: r._id,
        reportNumber: r.reportNumber,
        status: r.status,
        property: r.property?.address ?? "",
        client: r.client?.company ?? "",
        dateIssued: r.dateIssued ?? "",
        updatedAt: r.updatedAt,
      }));
  },
});

// Takes a plain string so a mangled URL shows "not found" instead of failing argument validation.
export const get = query({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    const id = ctx.db.normalizeId("reports", args.id);
    if (!identity || !id) return null;
    const report = await ctx.db.get(id);
    return report && report.clerkUserId === identity.subject ? report : null;
  },
});

// Creates a draft straight away, prefilled from the company profile and defaults.
export const create = mutation({
  args: {},
  handler: async (ctx) => {
    const clerkUserId = await requireUser(ctx);
    const company = await requireCompany(ctx, clerkUserId);
    const d = company.defaults;
    return ctx.db.insert("reports", {
      clerkUserId,
      companyId: company._id,
      reportNumber: await nextReportNumber(ctx, company),
      status: "draft",
      dateIssued: new Date().toISOString().slice(0, 10),
      validDays: DEFAULT_VALID_DAYS,
      instruction: {
        instructedBy: { name: "", role: "", company: "" },
        instructionDate: "",
        instructionNote: "",
        inspectionDate: "",
        inspectionNote: "",
        rainfall: "",
        rainfallNote: "",
        areasSurveyed: "",
        areasNote: "",
        occupancy: "",
        occupancyNote: "",
        background: "",
        backgroundBullets: [],
        agreedScope: [],
        methodology: d.methodology,
        limitations: d.limitations,
        disclosure: d.disclosure,
      },
      inspector: {
        name: company.inspector.name,
        title: company.inspector.title,
        license: company.license,
        certifications: company.certifications,
        insurance: company.insurance,
      },
      rating: { factors: DEFAULT_FACTORS },
      ...prefillSections(d),
      updatedAt: Date.now(),
    });
  },
});

// Autosave: patches whichever sections the wizard sends.
export const update = mutation({
  args: { id: v.id("reports"), patch: editableObject },
  handler: async (ctx, { id, patch }) => {
    const report = await ownedReport(ctx, id);
    validatePatch(patch);
    await ctx.db.patch(report._id, { ...patch, updatedAt: Date.now() });
  },
});

export const remove = mutation({
  args: { id: v.id("reports") },
  handler: async (ctx, { id }) => {
    const report = await ownedReport(ctx, id);
    await deleteReportPhotos(ctx, report._id);
    if (report.pdfStorageId) await ctx.storage.delete(report.pdfStorageId);
    await ctx.db.delete(report._id);
  },
});

// Copies the report as a new draft with its own number; photos, the PDF and generation history are not copied.
export const duplicate = mutation({
  args: { id: v.id("reports") },
  handler: async (ctx, { id }) => {
    const report = await ownedReport(ctx, id);
    const company = await requireCompany(ctx, report.clerkUserId);
    const { _id, _creationTime, firstGeneratedAt, generatedAt, pdfStorageId, coverPhotoId, ...copy } = report;
    return ctx.db.insert("reports", {
      ...copy,
      reportNumber: await nextReportNumber(ctx, company),
      status: "draft",
      updatedAt: Date.now(),
    });
  },
});
