import { getStripe } from '../lib/stripe.js';
import { isValidPlan, isValidPeriod, priceLookupKey } from '../lib/plans.js';

function json(body, status = 200) {
  return Response.json(body, { status });
}

async function findPrice(stripe, plan, period) {
  const { data } = await stripe.prices.list({
    lookup_keys: [priceLookupKey(plan, period)],
    active: true,
    limit: 1,
  });
  return data[0];
}

// POST { plan: "starter" | "crew" | "volume", period: "monthly" | "yearly" }
// Returns { url } for the Stripe-hosted Checkout page.
export async function POST(request) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const { plan, period } = payload ?? {};
  if (!isValidPlan(plan) || !isValidPeriod(period)) {
    return json({ error: 'Unknown plan or billing period' }, 400);
  }

  try {
    const stripe = getStripe();
    const price = await findPrice(stripe, plan, period);
    if (!price) {
      return json({ error: 'This plan is not available yet' }, 404);
    }

    const origin = new URL(request.url).origin;
    const session = await stripe.checkout.sessions.create({
      line_items: [{ price: price.id, quantity: 1 }],
      managed_payments: { enabled: true },
      mode: 'subscription',
      success_url: `${origin}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/#pricing`,
      metadata: { scopeify_plan: plan, billing_period: period },
      subscription_data: { metadata: { scopeify_plan: plan, billing_period: period } },
    });

    return json({ url: session.url });
  } catch (error) {
    console.error('Failed to create checkout session', error);
    return json({ error: 'Could not start checkout' }, 500);
  }
}
