// Scopeify plan catalog. Amounts are in cents (USD) and must match the pricing cards in index.html.
// Each price gets a lookup_key so the checkout endpoint can find it without hard-coded price IDs.

// SaaS - business use. Eligible for Managed Payments:
// https://docs.stripe.com/payments/managed-payments/eligibility#eligible-tax-codes
export const SCOPEIFY_TAX_CODE = 'txcd_10103001';

export const PLANS = {
  starter: {
    name: 'Scopeify Starter',
    description: 'Up to 10 inspection reports each month.',
    prices: { monthly: 6500, yearly: 69900 },
  },
  crew: {
    name: 'Scopeify Crew',
    description: 'Up to 20 inspection reports each month.',
    prices: { monthly: 8000, yearly: 89900 },
  },
  volume: {
    name: 'Scopeify Volume',
    description: 'Up to 30 inspection reports each month.',
    prices: { monthly: 9000, yearly: 99900 },
  },
};

export const BILLING_PERIODS = {
  monthly: 'month',
  yearly: 'year',
};

export function priceLookupKey(plan, period) {
  return `scopeify_${plan}_${period}`;
}

export function isValidPlan(plan) {
  return Object.hasOwn(PLANS, plan);
}

export function isValidPeriod(period) {
  return Object.hasOwn(BILLING_PERIODS, period);
}
