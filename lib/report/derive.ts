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
