// Creates the Scopeify products and their monthly + yearly prices in Stripe.
// Safe to re-run: anything that already exists (matched by price lookup_key) is reused.
//
// Usage: STRIPE_SECRET_KEY=sk_test_... npm run create-products

import { getStripe } from '../lib/stripe.js';
import { PLANS, BILLING_PERIODS, SCOPEIFY_TAX_CODE, priceLookupKey } from '../lib/plans.js';

const stripe = getStripe();

async function findPricesByLookupKey(lookupKeys) {
  const { data } = await stripe.prices.list({ lookup_keys: lookupKeys, active: true, limit: 10 });
  return Object.fromEntries(data.map((price) => [price.lookup_key, price]));
}

async function createProductWithMonthlyPrice(plan, details) {
  // Digital product with an eligible tax code and a default price, as Managed Payments requires.
  const product = await stripe.products.create({
    name: details.name,
    description: details.description,
    tax_code: SCOPEIFY_TAX_CODE,
    default_price_data: {
      currency: 'usd',
      unit_amount: details.prices.monthly,
      recurring: { interval: BILLING_PERIODS.monthly },
    },
    metadata: { scopeify_plan: plan },
  });
  const monthlyPrice = await stripe.prices.update(product.default_price, {
    lookup_key: priceLookupKey(plan, 'monthly'),
  });
  return { productId: product.id, monthlyPrice };
}

async function ensurePlan(plan, details) {
  const monthlyKey = priceLookupKey(plan, 'monthly');
  const yearlyKey = priceLookupKey(plan, 'yearly');
  const existing = await findPricesByLookupKey([monthlyKey, yearlyKey]);

  let productId;
  let monthlyPrice = existing[monthlyKey];
  if (monthlyPrice) {
    productId = typeof monthlyPrice.product === 'string' ? monthlyPrice.product : monthlyPrice.product.id;
    await stripe.products.update(productId, { tax_code: SCOPEIFY_TAX_CODE });
  } else {
    ({ productId, monthlyPrice } = await createProductWithMonthlyPrice(plan, details));
  }

  let yearlyPrice = existing[yearlyKey];
  if (!yearlyPrice) {
    yearlyPrice = await stripe.prices.create({
      product: productId,
      currency: 'usd',
      unit_amount: details.prices.yearly,
      recurring: { interval: BILLING_PERIODS.yearly },
      lookup_key: yearlyKey,
    });
  }

  return { plan, productId, monthlyPriceId: monthlyPrice.id, yearlyPriceId: yearlyPrice.id };
}

const results = [];
for (const [plan, details] of Object.entries(PLANS)) {
  results.push(await ensurePlan(plan, details));
}
console.table(results);
