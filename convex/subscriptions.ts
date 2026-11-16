import { v } from "convex/values";
import { internalMutation, internalQuery, query, type QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import type { UserIdentity } from "convex/server";

// Test/owner accounts that skip the paywall and the monthly limit. Set in Convex, never in code:
//   npx convex env set UNLIMITED_USERS "user_abc,owner@example.com"
// Entries are Clerk user IDs, or emails (matched only when Clerk says the email is verified).
export function isUnlimited(identity: UserIdentity): boolean {
  const list = (process.env.UNLIMITED_USERS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const email = identity.emailVerified ? identity.email?.toLowerCase() : undefined;
  return list.includes(identity.subject.toLowerCase()) || (!!email && list.includes(email));
}

// Statuses where the customer still has (or is about to regain) access, so a second checkout
// would double-bill them.
export const LIVE_STATUSES = new Set(["active", "trialing", "past_due", "incomplete"]);

export function pickCurrent(rows: Doc<"subscriptions">[]): Doc<"subscriptions"> | null {
  const live = rows.filter((row) => LIVE_STATUSES.has(row.status));
  const pool = live.length > 0 ? live : rows;
  return pool.sort((a, b) => b._creationTime - a._creationTime)[0] ?? null;
}

export async function subscriptionsForUser(ctx: QueryCtx, clerkUserId: string) {
  return ctx.db
    .query("subscriptions")
    .withIndex("by_user", (q) => q.eq("clerkUserId", clerkUserId))
    .collect();
}

// The signed-in user's current subscription, or null if they have never paid.
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    if (isUnlimited(identity)) {
      return { plan: null, billingPeriod: null, status: "unlimited", currentPeriodEnd: null, isActive: true };
    }
    const current = pickCurrent(await subscriptionsForUser(ctx, identity.subject));
    if (!current) return null;
    return {
      plan: current.plan ?? null,
      billingPeriod: current.billingPeriod ?? null,
      status: current.status,
      currentPeriodEnd: current.currentPeriodEnd ?? null,
      isActive: LIVE_STATUSES.has(current.status),
    };
  },
});

export const hasLiveSubscription = internalQuery({
  args: { clerkUserId: v.string() },
  handler: async (ctx, { clerkUserId }) => {
    const rows = await subscriptionsForUser(ctx, clerkUserId);
    return rows.some((row) => LIVE_STATUSES.has(row.status));
  },
});

// Called by the Stripe webhook. Only the fields passed in are written, so events that
// arrive out of order never erase data saved by an earlier event.
export const saveFromStripe = internalMutation({
  args: {
    clerkUserId: v.string(),
    stripeCustomerId: v.string(),
    stripeSubscriptionId: v.string(),
    status: v.string(),
    plan: v.optional(v.string()),
    billingPeriod: v.optional(v.string()),
    currentPeriodEnd: v.optional(v.number()),
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("subscriptions")
      .withIndex("by_stripe_subscription", (q) => q.eq("stripeSubscriptionId", args.stripeSubscriptionId))
      .unique();
    const fields = Object.fromEntries(Object.entries(args).filter(([, value]) => value !== undefined));
    if (existing) {
      await ctx.db.patch(existing._id, fields);
      return existing._id;
    }
    return ctx.db.insert("subscriptions", args);
  },
});
