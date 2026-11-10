import { getStripe } from '../lib/stripe.js';
import { saveSubscription } from '../lib/subscriptions-store.js';

// Stripe moved current_period_end onto subscription items in newer API versions; support both shapes.
function periodEnd(subscription) {
  const seconds = subscription.items?.data?.[0]?.current_period_end ?? subscription.current_period_end;
  return seconds ? new Date(seconds * 1000).toISOString() : undefined;
}

// Lookup keys look like "scopeify_crew_yearly"; this keeps plan changes made in the
// Stripe Dashboard or Link reflected in the saved row.
function planFromSubscription(subscription) {
  const lookupKey = subscription.items?.data?.[0]?.price?.lookup_key ?? '';
  const [, plan, period] = lookupKey.split('_');
  return {
    plan: plan ?? subscription.metadata?.scopeify_plan,
    billing_period: period ?? subscription.metadata?.billing_period,
  };
}

function idOf(value) {
  return typeof value === 'string' ? value : value?.id;
}

async function recordCompletedCheckout(stripe, session) {
  if (session.mode !== 'subscription' || !session.subscription) return;

  const subscription = await stripe.subscriptions.retrieve(idOf(session.subscription));
  const { plan, billing_period } = planFromSubscription(subscription);

  await saveSubscription({
    stripe_subscription_id: subscription.id,
    stripe_customer_id: idOf(session.customer),
    stripe_checkout_session_id: session.id,
    email: session.customer_details?.email?.toLowerCase(),
    plan: plan ?? session.metadata?.scopeify_plan,
    billing_period: billing_period ?? session.metadata?.billing_period,
    status: subscription.status,
    current_period_end: periodEnd(subscription),
  });
}

async function recordSubscriptionChange(subscription) {
  const { plan, billing_period } = planFromSubscription(subscription);
  await saveSubscription({
    stripe_subscription_id: subscription.id,
    stripe_customer_id: idOf(subscription.customer),
    plan,
    billing_period,
    status: subscription.status,
    current_period_end: periodEnd(subscription),
  });
}

export async function POST(request) {
  const signature = request.headers.get('stripe-signature');
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature || !webhookSecret) {
    return new Response('Missing signature or webhook secret', { status: 400 });
  }

  const stripe = getStripe();
  const rawBody = await request.text();

  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (error) {
    console.error('Stripe webhook signature check failed', error.message);
    return new Response('Invalid signature', { status: 400 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
        await recordCompletedCheckout(stripe, event.data.object);
        break;
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        await recordSubscriptionChange(event.data.object);
        break;
      default:
        break;
    }
  } catch (error) {
    // A non-2xx response makes Stripe retry the event later.
    console.error(`Failed to handle ${event.type}`, error);
    return new Response('Handler error', { status: 500 });
  }

  return Response.json({ received: true });
}
