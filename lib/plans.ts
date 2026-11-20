// Scopeify plan catalog, shared by the Convex backend and the app pages.
// Amounts are in cents (USD) and must match the pricing cards on the landing page.

export const PLAN_IDS = ["starter", "crew", "volume"] as const;
export const BILLING_PERIODS = ["monthly", "yearly"] as const;

export type PlanId = (typeof PLAN_IDS)[number];
export type BillingPeriod = (typeof BILLING_PERIODS)[number];

export const PLANS: Record<
  PlanId,
  { name: string; reports: number; prices: Record<BillingPeriod, number> }
> = {
  starter: { name: "Starter", reports: 10, prices: { monthly: 8500, yearly: 69900 } },
  crew: { name: "Crew", reports: 20, prices: { monthly: 10000, yearly: 89900 } },
  volume: { name: "Volume", reports: 30, prices: { monthly: 12000, yearly: 99900 } },
};

// SaaS - business use. Eligible for Stripe Managed Payments.
export const SCOPEIFY_TAX_CODE = "txcd_10103001";

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === "string" && (PLAN_IDS as readonly string[]).includes(value);
}

export function isBillingPeriod(value: unknown): value is BillingPeriod {
  return typeof value === "string" && (BILLING_PERIODS as readonly string[]).includes(value);
}

// Lookup keys let Stripe prices be found without hard-coding price IDs, e.g. "scopeify_crew_yearly".
export function priceLookupKey(plan: PlanId, period: BillingPeriod): string {
  return `scopeify_${plan}_${period}`;
}

export function parseLookupKey(lookupKey: string | null | undefined) {
  const [prefix, plan, period] = (lookupKey ?? "").split("_");
  if (prefix !== "scopeify" || !isPlanId(plan) || !isBillingPeriod(period)) return null;
  return { plan, period };
}

export function formatPrice(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}
