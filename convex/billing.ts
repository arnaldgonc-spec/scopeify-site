"use node";

import Stripe from "stripe";
import { ConvexError, v } from "convex/values";
import { action, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import {
  PLANS,
  SCOPEIFY_TAX_CODE,
  isBillingPeriod,
  isPlanId,
  priceLookupKey,
  type BillingPeriod,
} from "../lib/plans";
import { idOf, subscriptionFields } from "./stripeMapping";

// Managed Payments needs the 2026-02-25.preview API version (or later), per the integration blueprint.
const STRIPE_API_VERSION = "2026-02-25.preview";

function stripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) throw new Error("STRIPE_SECRET_KEY is not set in the Convex dashboard");
  return new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION as Stripe.LatestApiVersion });
}

function siteUrl() {
  return (process.env.SITE_URL ?? "https://www.tryscopeify.com").replace(/\/$/, "");
}

// Starts a Stripe-hosted checkout for the signed-in user and returns its URL.
export const createCheckoutSession = action({
  args: { plan: v.string(), period: v.string(), email: v.optional(v.string()) },
  handler: async (ctx, { plan, period, email }): Promise<string> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("not_signed_in");
    if (!isPlanId(plan) || !isBillingPeriod(period)) throw new ConvexError("unknown_plan");

    const alreadySubscribed = await ctx.runQuery(internal.subscriptions.hasLiveSubscription, {
      clerkUserId: identity.subject,
    });
    if (alreadySubscribed) throw new ConvexError("already_subscribed");

    const stripe = stripeClient();
    const { data: prices } = await stripe.prices.list({
      lookup_keys: [priceLookupKey(plan, period)],
      active: true,
      limit: 1,
    });
    if (!prices[0]) throw new ConvexError("plan_not_available");

    const planMetadata = { clerkUserId: identity.subject, scopeify_plan: plan, billing_period: period };
    const session = await stripe.checkout.sessions.create({
      line_items: [{ price: prices[0].id, quantity: 1 }],
      managed_payments: { enabled: true },
      mode: "subscription",
      client_reference_id: identity.subject,
      customer_email: email?.includes("@") ? email : undefined,
      success_url: `${siteUrl()}/dashboard?checkout=success`,
      cancel_url: `${siteUrl()}/#pricing`,
      metadata: planMetadata,
      subscription_data: { metadata: planMetadata },
    } as Stripe.Checkout.SessionCreateParams);

    if (!session.url) throw new Error("Stripe did not return a checkout URL");
    return session.url;
  },
});

// Verifies and handles a webhook event from Stripe. Returns false for a bad signature;
// throws on other failures so Stripe retries the event.
export const handleStripeWebhook = internalAction({
  args: { payload: v.string(), signature: v.string() },
  handler: async (ctx, { payload, signature }): Promise<boolean> => {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) throw new Error("STRIPE_WEBHOOK_SECRET is not set in the Convex dashboard");
    const stripe = stripeClient();

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
    } catch {
      return false;
    }

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        if (session.mode !== "subscription" || !session.subscription) break;
        const subscription = await stripe.subscriptions.retrieve(idOf(session.subscription));
        const clerkUserId = session.client_reference_id ?? subscription.metadata?.clerkUserId;
        if (!clerkUserId) break;
        await ctx.runMutation(internal.subscriptions.saveFromStripe, {
          ...subscriptionFields(subscription),
          clerkUserId,
          email: session.customer_details?.email?.toLowerCase() ?? undefined,
        });
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const subscription = event.data.object;
        const clerkUserId = subscription.metadata?.clerkUserId;
        if (!clerkUserId) break;
        await ctx.runMutation(internal.subscriptions.saveFromStripe, {
          ...subscriptionFields(subscription),
          clerkUserId,
        });
        break;
      }
      default:
        break;
    }
    return true;
  },
});

// One-time setup: creates the Starter/Crew/Volume products with monthly + yearly prices.
// Safe to run again; existing prices are matched by lookup key. Run it from the Convex
// dashboard (Functions → billing:createStripeProducts → Run). Also run it after changing an
// amount in lib/plans.ts: Stripe prices can't be edited, so a new price takes over the lookup
// key and the old one is archived. Existing subscribers stay on the price they signed up at.
export const createStripeProducts = internalAction({
  args: {},
  handler: async () => {
    const stripe = stripeClient();
    const results: Record<string, string> = {};

    const replaceIfChanged = async (price: Stripe.Price, amount: number, interval: "month" | "year") => {
      if (price.unit_amount === amount) return price;
      const productId = idOf(price.product as string | { id: string });
      const next = await stripe.prices.create({
        product: productId,
        currency: "usd",
        unit_amount: amount,
        recurring: { interval },
        lookup_key: price.lookup_key!,
        transfer_lookup_key: true,
      });
      // A product's default price can't be archived, so move the default first (monthly is the default).
      if (interval === "month") await stripe.products.update(productId, { default_price: next.id });
      await stripe.prices.update(price.id, { active: false });
      return next;
    };

    for (const [plan, details] of Object.entries(PLANS)) {
      const key = (period: BillingPeriod) => priceLookupKey(plan as keyof typeof PLANS, period);
      const { data: existing } = await stripe.prices.list({
        lookup_keys: [key("monthly"), key("yearly")],
        active: true,
        limit: 10,
      });
      const byKey = new Map(existing.map((price) => [price.lookup_key, price]));

      let productId: string;
      let monthly = byKey.get(key("monthly"));
      if (monthly) {
        productId = idOf(monthly.product as string | { id: string });
        await stripe.products.update(productId, { tax_code: SCOPEIFY_TAX_CODE });
      } else {
        // Digital product with an eligible tax code and a default price, as Managed Payments requires.
        const product = await stripe.products.create({
          name: `Scopeify ${details.name}`,
          description: `Up to ${details.reports} inspection reports each month.`,
          tax_code: SCOPEIFY_TAX_CODE,
          default_price_data: {
            currency: "usd",
            unit_amount: details.prices.monthly,
            recurring: { interval: "month" },
          },
          metadata: { scopeify_plan: plan },
        });
        productId = product.id;
        monthly = await stripe.prices.update(idOf(product.default_price as string), {
          lookup_key: key("monthly"),
        });
      }

      let yearly = byKey.get(key("yearly"));
      if (!yearly) {
        yearly = await stripe.prices.create({
          product: productId,
          currency: "usd",
          unit_amount: details.prices.yearly,
          recurring: { interval: "year" },
          lookup_key: key("yearly"),
        });
      }

      monthly = await replaceIfChanged(monthly, details.prices.monthly, "month");
      yearly = await replaceIfChanged(yearly, details.prices.yearly, "year");

      results[key("monthly")] = monthly.id;
      results[key("yearly")] = yearly.id;
    }
    return results;
  },
});
