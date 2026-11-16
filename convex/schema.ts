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
};

export type CompanyDefaults = Infer<typeof companyDefaults>;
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
    firstGeneratedAt: v.optional(v.number()),
    generatedAt: v.optional(v.number()),
    updatedAt: v.number(),
  })
    .index("by_user", ["clerkUserId"])
    .index("by_user_and_firstGeneratedAt", ["clerkUserId", "firstGeneratedAt"]),
});
