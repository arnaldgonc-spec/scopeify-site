import { defineSchema, defineTable } from "convex/server";
import { v, type Infer } from "convex/values";

// Shared validators: used by the schema and by mutation args so they can never drift apart.
// Free-text fields are plain strings; an empty string means "not filled in".
export const titledText = v.object({ title: v.string(), text: v.string() });

const warrantyTerm = v.object({ years: v.optional(v.number()), note: v.string() });

export const companyDefaults = v.object({
  coverTagline: v.string(),
  methodology: v.string(),
  limitations: v.array(titledText),
  disclosure: v.string(),
  warranty: v.object({ manufacturer: warrantyTerm, workmanship: warrantyTerm, leakResponse: warrantyTerm }),
  warrantyCovers: v.string(),
  warrantyExcludes: v.string(),
  completionDocs: v.array(v.string()),
  nextSteps: v.array(titledText),
  reinspection: v.string(),
  pricingNote: v.string(),
  invoiceTerms: v.string(),
  terms: v.object({
    useOfReport: v.string(),
    pricingAndWorks: v.string(),
    notIncluded: v.string(),
    acceptance: v.string(),
  }),
});

// Everything the user edits on /settings (the logo is set separately, after upload).
export const companyProfile = {
  name: v.string(),
  phone: v.string(),
  email: v.string(),
  website: v.string(),
  address: v.object({ street: v.string(), city: v.string(), state: v.string(), zip: v.string() }),
  state: v.string(), // state of operation / licensing, e.g. "IL"
  inBusinessSince: v.optional(v.number()),
  license: v.object({ number: v.string(), expiry: v.string() }),
  insurance: v.object({ summary: v.string(), note: v.string() }),
  certifications: v.array(v.object({ name: v.string(), number: v.string() })),
  inspector: v.object({ name: v.string(), title: v.string(), phone: v.string(), email: v.string() }),
  defaults: companyDefaults,
};

// Report sections the wizard edits. Later milestones add their sections here as optional fields.
export const reportClient = v.object({
  company: v.string(),
  contactName: v.string(),
  role: v.string(),
  phone: v.string(),
  email: v.string(),
});
export const reportProperty = v.object({ address: v.string(), city: v.string(), state: v.string(), zip: v.string() });
export const reportInstruction = v.object({
  instructedBy: v.object({ name: v.string(), role: v.string(), company: v.string() }),
  instructionDate: v.string(),
  instructionNote: v.string(),
  inspectionDate: v.string(), // ISO date, required to generate
  inspectionNote: v.string(), // time window + weather, e.g. "08:10–13:40 · 78°F, partly cloudy"
  rainfall: v.string(),
  rainfallNote: v.string(),
  areasSurveyed: v.string(),
  areasNote: v.string(),
  occupancy: v.string(),
  occupancyNote: v.string(),
  background: v.string(),
  backgroundBullets: v.array(v.string()),
  agreedScope: v.array(v.string()),
  methodology: v.string(),
  limitations: v.array(titledText),
  disclosure: v.string(),
});
export const reportInspector = v.object({
  name: v.string(),
  title: v.string(),
  license: v.object({ number: v.string(), expiry: v.string() }),
  certifications: v.array(v.object({ name: v.string(), number: v.string() })),
  insurance: v.object({ summary: v.string(), note: v.string() }),
});
export const reportRoof = v.object({ system: v.string(), areaSqft: v.optional(v.number()) });
export const ratingFactor = v.object({
  name: v.string(),
  weightPct: v.number(), // integer percent; all factors must total 100 to generate
  score: v.optional(v.number()), // 0–10
  basis: v.string(),
});


// Lists inside a report carry their own client-generated ids (stable across reorder) so photos,
// map markers and line items can point at a defect.
export const assessmentRow = v.object({
  id: v.string(),
  group: v.string(),
  attribute: v.string(),
  observed: v.string(),
  requirement: v.string(),
  referenceIds: v.array(v.string()),
  status: v.string(), // one of STATUSES in lib/report/derive.ts, or "" when not assessed
  statusNote: v.string(), // e.g. "11 of 14"
});
export const defect = v.object({
  id: v.string(),
  title: v.string(),
  priority: v.union(v.literal("P1"), v.literal("P2"), v.literal("P3"), v.literal("P4")),
  category: v.union(v.literal("Water ingress"), v.literal("Non-compliant"), v.literal("Maintenance"), v.literal("Height safety")),
  location: v.string(),
  observation: v.string(),
  cause: v.string(),
  recommendation: v.string(),
  referenceIds: v.array(v.string()),
  referenceNote: v.string(), // optional wording for the "Reference:" line; defaults to the cited codes
  quantities: v.array(v.object({ item: v.string(), qty: v.string(), unit: v.string() })),
  trade: v.string(),
  worksRequired: v.string(),
  quantitySummary: v.string(),
  indicativeCostCents: v.optional(v.number()),
  includedInDefectId: v.optional(v.string()),
  sortOrder: v.number(),
});
export const customReference = v.object({
  id: v.string(),
  code: v.string(),
  title: v.string(),
  summary: v.string(),
  publisher: v.string(),
});
export const roofMap = v.object({
  northArrow: v.boolean(),
  caption: v.string(), // small note under the map, e.g. "Plan derived from aerial imagery. Not a survey drawing."
  markers: v.array(
    v.object({
      id: v.string(),
      type: v.string(), // one of MARKER_TYPES in lib/report/derive.ts
      x: v.number(), // percent 0–100 of the image width
      y: v.number(), // percent 0–100 of the image height
      defectId: v.optional(v.string()),
      label: v.string(),
    }),
  ),
});
export const remediationOption = v.object({
  id: v.string(),
  title: v.string(),
  summary: v.string(), // one line under the option in the financial summary
  recommended: v.boolean(),
  indicativeCostCents: v.optional(v.number()),
  serviceLife: v.string(),
  warrantyPosition: v.string(),
  rows: v.object({
    scope: v.string(),
    initialCost: v.string(),
    tenYearTotal: v.string(),
    expectedLife: v.string(),
    warranty: v.string(),
    findingsResolved: v.string(),
    codeCompliance: v.string(),
    insurancePosition: v.string(),
    tenantDisruption: v.string(),
    risk: v.string(),
  }),
});
export const lineItem = v.object({
  id: v.string(),
  title: v.string(),
  description: v.string(),
  quantity: v.string(), // e.g. "42,800 SF", "1 LS"
  resolvesDefectIds: v.array(v.string()),
  amountCents: v.optional(v.number()),
});
export const paymentTerms = v.object({
  depositPct: v.optional(v.number()),
  depositNote: v.string(),
  progressPct: v.optional(v.number()),
  progressNote: v.string(),
  finalPct: v.optional(v.number()),
  finalNote: v.string(),
});
export const reportWarranty = v.object({
  manufacturer: warrantyTerm,
  workmanship: warrantyTerm,
  leakResponse: warrantyTerm,
  covers: v.string(),
  excludes: v.string(),
  completionDocs: v.array(v.string()),
});
export const reportConclusion = v.object({ nextSteps: v.array(titledText), reinspection: v.string(), pricingNote: v.string() });
export const reportTerms = v.object({ useOfReport: v.string(), pricingAndWorks: v.string(), notIncluded: v.string(), acceptance: v.string() });
// Narrative texts (typed by the user; AI drafting fills the same fields later).
export const reportNarrative = v.object({
  instructionLead: v.string(),
  executiveLead: v.string(),
  summaryOfFindings: v.string(),
  assessmentNote: v.string(),
  mapNote: v.string(),
  optionsLead: v.string(),
  optionsAssessment: v.string(),
  investmentLead: v.string(),
  invoiceTerms: v.string(),
  conclusionLead: v.string(),
  conclusionBody: v.string(),
  recommendationCallout: v.string(),
});

// Everything the wizard autosaves; every field optional so a save can send just what changed.
export const reportEditable = {
  dateIssued: v.optional(v.string()),
  validDays: v.optional(v.number()),
  client: v.optional(reportClient),
  property: v.optional(reportProperty),
  instruction: v.optional(reportInstruction),
  inspector: v.optional(reportInspector),
  roof: v.optional(reportRoof),
  rating: v.optional(v.object({ factors: v.array(ratingFactor) })),
  assessment: v.optional(v.array(assessmentRow)),
  defects: v.optional(v.array(defect)),
  customReferences: v.optional(v.array(customReference)),
  roofMap: v.optional(roofMap),
  options: v.optional(v.array(remediationOption)),
  lineItems: v.optional(v.array(lineItem)),
  paymentTerms: v.optional(paymentTerms),
  upgrades: v.optional(v.array(lineItem)),
  warranty: v.optional(reportWarranty),
  conclusion: v.optional(reportConclusion),
  terms: v.optional(reportTerms),
  narrative: v.optional(reportNarrative),
  coverPhotoId: v.optional(v.id("photos")),
};

export type CompanyDefaults = Infer<typeof companyDefaults>;
export type AssessmentRow = Infer<typeof assessmentRow>;
export type Defect = Infer<typeof defect>;
export type LineItem = Infer<typeof lineItem>;
export type RemediationOption = Infer<typeof remediationOption>;
export type ReportNarrative = Infer<typeof reportNarrative>;
export type RatingFactor = Infer<typeof ratingFactor>;
const companyProfileObject = v.object(companyProfile);
export type CompanyProfile = Infer<typeof companyProfileObject>;

export default defineSchema({
  // One row per Stripe subscription, linked to the Clerk user who started checkout.
  subscriptions: defineTable({
    clerkUserId: v.string(),
    stripeCustomerId: v.string(),
    stripeSubscriptionId: v.string(),
    plan: v.optional(v.string()),
    billingPeriod: v.optional(v.string()),
    status: v.string(),
    currentPeriodEnd: v.optional(v.number()),
    email: v.optional(v.string()),
  })
    .index("by_user", ["clerkUserId"])
    .index("by_stripe_subscription", ["stripeSubscriptionId"]),

  // One company profile per Clerk user (team seats are out of scope).
  companies: defineTable({
    clerkUserId: v.string(),
    ...companyProfile,
    logoStorageId: v.optional(v.id("_storage")),
    nextReportNumber: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["clerkUserId"])
    .index("by_logo", ["logoStorageId"]),

  reports: defineTable({
    clerkUserId: v.string(),
    companyId: v.id("companies"),
    reportNumber: v.string(), // SCO-YYYY-####, per company
    status: v.union(v.literal("draft"), v.literal("generated")),
    ...reportEditable,
    firstGeneratedAt: v.optional(v.number()), // set once; this is what counts against the plan
    generatedAt: v.optional(v.number()),
    pdfStorageId: v.optional(v.id("_storage")),
    updatedAt: v.number(),
  })
    .index("by_user", ["clerkUserId"])
    .index("by_user_and_firstGeneratedAt", ["clerkUserId", "firstGeneratedAt"]),

  // Report photos, plus the roof map image (kind "map"). Order gives the photo numbers (Photo 01, 02…).
  photos: defineTable({
    clerkUserId: v.string(),
    reportId: v.id("reports"),
    storageId: v.id("_storage"),
    kind: v.union(v.literal("photo"), v.literal("map")),
    location: v.string(),
    subject: v.string(),
    defectId: v.optional(v.string()), // undefined = Context (general site photo)
    sortOrder: v.number(),
  })
    .index("by_report", ["reportId", "sortOrder"])
    .index("by_storage", ["storageId"]),
});
