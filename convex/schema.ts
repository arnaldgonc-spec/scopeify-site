import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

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
});
