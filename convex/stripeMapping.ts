import type Stripe from "stripe";
import { parseLookupKey } from "../lib/plans";

// Turns a Stripe subscription into the fields saved in the subscriptions table.
export function subscriptionFields(subscription: Stripe.Subscription) {
  const item = subscription.items?.data?.[0];
  const fromLookupKey = parseLookupKey(item?.price?.lookup_key);
  // Newer API versions put current_period_end on the item; older ones on the subscription.
  const periodEndSeconds =
    (item as { current_period_end?: number } | undefined)?.current_period_end ??
    (subscription as unknown as { current_period_end?: number }).current_period_end;

  return {
    stripeSubscriptionId: subscription.id,
    stripeCustomerId: idOf(subscription.customer),
    status: subscription.status,
    plan: fromLookupKey?.plan ?? subscription.metadata?.scopeify_plan,
    billingPeriod: fromLookupKey?.period ?? subscription.metadata?.billing_period,
    currentPeriodEnd: periodEndSeconds ? periodEndSeconds * 1000 : undefined,
  };
}

export function idOf(value: string | { id: string } | null | undefined): string {
  if (!value) return "";
  return typeof value === "string" ? value : value.id;
}
