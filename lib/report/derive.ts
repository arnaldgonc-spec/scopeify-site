// Every derived value in a report (rating, bands, D numbering, counts, totals) is computed here and only here,
// so the wizard, the live preview and the PDF always show the same numbers.

export interface Factor {
  weightPct: number;
  score?: number;
}

export const RATING_BANDS = [
  { min: 9, label: "Excellent", meaning: "As-new, no action" },
  { min: 7, label: "Good", meaning: "Routine maintenance only" },
  { min: 5, label: "Fair", meaning: "Defined repairs, life extendable" },
  { min: 3, label: "Marginal", meaning: "Significant works, plan capital" },
  { min: 0, label: "Poor", meaning: "End of life, replacement" },
] as const;

export type RatingBand = (typeof RATING_BANDS)[number];

export function weightsTotal(factors: readonly Factor[]): number {
  return factors.reduce((sum, f) => sum + f.weightPct, 0);
}

export function isValidScore(score: number | undefined): score is number {
  return score !== undefined && Number.isFinite(score) && score >= 0 && score <= 10;
}

export function ratingBand(rating: number): RatingBand {
  return RATING_BANDS.find((band) => rating >= band.min) ?? RATING_BANDS[RATING_BANDS.length - 1];
}

export interface RatingResult {
  weighted: number; // weighted total, to 2 decimals
  rating: number; // weighted total rounded to the nearest 0.5
  band: RatingBand;
}

// Null until weights total 100 and every factor has a 0–10 score.
export function computeRating(factors: readonly Factor[]): RatingResult | null {
  if (factors.length === 0 || weightsTotal(factors) !== 100) return null;
  if (!factors.every((f) => isValidScore(f.score))) return null;
  // Work in hundredths so 0.1-style float error never tips a .25 the wrong way when rounding.
  const hundredths = Math.round(factors.reduce((sum, f) => sum + (f.score as number) * f.weightPct, 0));
  const weighted = hundredths / 100;
  const rating = Math.round(hundredths / 50) / 2;
  return { weighted, rating, band: ratingBand(rating) };
}

// Each factor's contribution to the weighted total (Appendix B's "weighted" column).
export function factorWeighted(factor: Factor): number | null {
  return isValidScore(factor.score) ? Math.round(factor.score * factor.weightPct) / 100 : null;
}

export const PRIORITIES = ["P1", "P2", "P3", "P4"] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface Numberable {
  id: string;
  priority: Priority;
  sortOrder: number;
}

// D-01, D-02… in priority order, then the user's order within a priority.
export function defectRefs(defects: readonly Numberable[]): Map<string, string> {
  const sorted = [...defects].sort(
    (a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || a.sortOrder - b.sortOrder,
  );
  return new Map(sorted.map((d, i) => [d.id, `D-${String(i + 1).padStart(2, "0")}`]));
}

// Counts per key, in the order of `keys`, with zero for keys that never occur.
export function countBy<K extends string>(values: readonly K[], keys: readonly K[]): Record<K, number> {
  return Object.fromEntries(keys.map((k) => [k, values.filter((value) => value === k).length])) as Record<K, number>;
}

// Money is integer cents everywhere; missing amounts count as zero.
export function sumCents(amounts: readonly (number | undefined)[]): number {
  return amounts.reduce<number>((sum, cents) => sum + (cents ?? 0), 0);
}

export function formatCents(cents: number): string {
  const digits = cents % 100 === 0 ? 0 : 2;
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatRating(rating: number): string {
  return Number.isInteger(rating) ? `${rating}` : rating.toFixed(1);
}

export const PRIORITY_INFO: Record<Priority, { label: string; timeframe: string; badge: string; color: string; definition: string }> = {
  P1: {
    label: "Immediate",
    timeframe: "Within 30 days",
    badge: "P1 · IMMEDIATE",
    color: "#c8372b",
    definition:
      "Active water entry, an imminent failure risk, or a safety exposure to anyone accessing the roof. Deferral carries a material and foreseeable increase in cost or risk.",
  },
  P2: {
    label: "Within 12 months",
    timeframe: "Within 12 months",
    badge: "P2 · 12 MONTHS",
    color: "#c0872e",
    definition: "A defect that is deteriorating and will progress to P1 if left. Not currently causing active damage but on a predictable path to it.",
  },
  P3: {
    label: "Within 3 years",
    timeframe: "Within 3 years",
    badge: "P3 · 3 YEARS",
    color: "#3e6b9e",
    definition:
      "A defect or non-compliance that should be resolved as part of planned expenditure, or that becomes mandatory at the point of a larger works package.",
  },
  P4: {
    label: "Monitor at next inspection",
    timeframe: "Monitor",
    badge: "P4 · MONITOR",
    color: "#7e8b9c",
    definition: "Recorded for completeness and for tracking against future inspections. No action required in the current cycle.",
  },
};

export const CATEGORIES = ["Water ingress", "Non-compliant", "Maintenance", "Height safety"] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_DEFINITIONS: Record<Category, string> = {
  "Water ingress": "The defect is causing, or will cause, water to enter the building or the roof assembly.",
  "Non-compliant":
    "The condition departs from a code requirement, a published standard, or a manufacturer specification. The applicable clause is cited in Appendix A.",
  Maintenance: "Deterioration or a servicing shortfall that does not in itself constitute water entry or a non-compliance.",
  "Height safety":
    "An exposure to persons accessing or working on the roof. Raised independently of the roofing condition and typically actionable on its own.",
};

export interface ContentsEntry {
  key: string;
  number: string; // "01".."10" for sections, "A".."D" for appendices
  title: string;
}

// Numbers only the sections and appendices that are actually present, so there are never gaps.
export function buildContents(
  sections: readonly { key: string; title: string }[],
  appendices: readonly { key: string; title: string }[],
): ContentsEntry[] {
  return [
    ...sections.map((s, i) => ({ ...s, number: String(i + 1).padStart(2, "0") })),
    ...appendices.map((a, i) => ({ ...a, number: String.fromCharCode(65 + i) })),
  ];
}

export const STATUSES = ["PASS", "FAIL", "MARGINAL", "RECORD", "N/A"] as const;
export const ASSESSMENT_GROUPS = ["Assembly", "Drainage", "Perimeter & details", "Safety & ancillary"] as const;
export const MARKER_TYPES = ["defect", "drain", "core", "leak", "label"] as const;
export type MarkerType = (typeof MARKER_TYPES)[number];

// Photo 01, 02… in the user's order.
export function photoNumbers(photos: readonly { _id: string }[]): Map<string, string> {
  return new Map(photos.map((p, i) => [p._id, String(i + 1).padStart(2, "0")]));
}

export interface CitableDefect {
  id: string;
  referenceIds: readonly string[];
}

// Appendix A: every reference actually cited, in library order, with the D refs that cite it
// (or "Preliminary assessment" when only the assessment table does).
export function citedReferences<R extends { id: string }>(
  library: readonly R[],
  defects: readonly CitableDefect[],
  refs: Map<string, string>,
  assessmentReferenceIds: readonly string[],
): { reference: R; appliedTo: string }[] {
  return library.flatMap((reference) => {
    const dRefs = defects
      .filter((d) => d.referenceIds.includes(reference.id))
      .map((d) => refs.get(d.id))
      .filter((r): r is string => !!r)
      .sort();
    if (dRefs.length) return [{ reference, appliedTo: dRefs.join(", ") }];
    return assessmentReferenceIds.includes(reference.id) ? [{ reference, appliedTo: "Preliminary assessment" }] : [];
  });
}

export interface CostedDefect extends Numberable {
  indicativeCostCents?: number;
  includedInDefectId?: string;
}

// Section 06: defects grouped by priority (empty priorities left out), each with its subtotal.
// "Included in D-xx" lines carry no cost of their own.
export function scopeByPriority<D extends CostedDefect>(defects: readonly D[], refs: Map<string, string>) {
  const ordered = [...defects].sort((a, b) => (refs.get(a.id) ?? "").localeCompare(refs.get(b.id) ?? ""));
  return PRIORITIES.map((priority) => {
    const rows = ordered.filter((d) => d.priority === priority);
    const subtotal = sumCents(rows.map((d) => (d.includedInDefectId ? 0 : d.indicativeCostCents)));
    return { priority, rows, subtotal };
  }).filter((g) => g.rows.length > 0);
}

// Payment terms must total exactly 100%.
export function paymentTermsTotal(t: { depositPct?: number; progressPct?: number; finalPct?: number }): number {
  return (t.depositPct ?? 0) + (t.progressPct ?? 0) + (t.finalPct ?? 0);
}
