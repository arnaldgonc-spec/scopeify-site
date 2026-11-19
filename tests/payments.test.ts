import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import Stripe from "stripe";
import schema from "../convex/schema";
import { api, internal } from "../convex/_generated/api";

const modules = import.meta.glob("../convex/**/*.ts");
const WEBHOOK_SECRET = "whsec_test_secret";

// Fake Stripe API: real webhook signing, fake network calls.
const stripeState = vi.hoisted(() => ({
  prices: [] as Array<Record<string, unknown>>,
  products: [] as Array<Record<string, unknown>>,
  sessionsCreated: [] as Array<Record<string, unknown>>,
  subscriptions: new Map<string, Record<string, unknown>>(),
  counter: 0,
}));

vi.mock("stripe", async (importOriginal) => {
  const actual = (await importOriginal()) as { default: typeof Stripe };
  class FakeStripe extends actual.default {
    constructor(key: string, config?: Stripe.StripeConfig) {
      super(key, config);
      const s = stripeState;
      const nextId = (prefix: string) => `${prefix}_${++s.counter}`;
      (this as unknown as Record<string, unknown>).prices = {
        list: async ({ lookup_keys }: { lookup_keys: string[] }) => ({
          data: s.prices.filter((p) => p.active && lookup_keys.includes(p.lookup_key as string)),
        }),
        update: async (id: string, params: Record<string, unknown>) =>
          Object.assign(s.prices.find((p) => p.id === id)!, params),
        create: async (params: Record<string, unknown>) => {
          const price = { id: nextId("price"), active: true, ...params };
          s.prices.push(price);
          return price;
        },
      };
      (this as unknown as Record<string, unknown>).products = {
        create: async (params: Record<string, any>) => {
          const product = { id: nextId("prod"), ...params, default_price: nextId("price") };
          s.products.push(product);
          s.prices.push({
            id: product.default_price,
            product: product.id,
            active: true,
            currency: params.default_price_data.currency,
            unit_amount: params.default_price_data.unit_amount,
            recurring: params.default_price_data.recurring,
          });
          return product;
        },
        update: async (id: string, params: Record<string, unknown>) =>
          Object.assign(s.products.find((p) => p.id === id)!, params),
      };
      (this as unknown as Record<string, unknown>).checkout = {
        sessions: {
          create: async (params: Record<string, unknown>) => {
            s.sessionsCreated.push(params);
            return { id: "cs_test_1", url: "https://checkout.stripe.com/c/pay/cs_test_1" };
          },
        },
      };
      (this as unknown as Record<string, unknown>).subscriptions = {
        retrieve: async (id: string) => s.subscriptions.get(id),
      };
    }
  }
  return { ...actual, default: FakeStripe };
});

function subscription(overrides: Record<string, unknown> = {}) {
  return {
    id: "sub_123",
    object: "subscription",
    customer: "cus_123",
    status: "active",
    metadata: { clerkUserId: "user_abc", scopeify_plan: "crew", billing_period: "yearly" },
    items: { data: [{ current_period_end: 1_800_000_000, price: { lookup_key: "scopeify_crew_yearly" } }] },
    ...overrides,
  };
}

function signedWebhook(event: Record<string, unknown>) {
  const payload = JSON.stringify({ object: "event", id: `evt_${Math.random()}`, ...event });
  const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET });
  return { method: "POST", body: payload, headers: { "stripe-signature": signature } };
}

beforeEach(() => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fake");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", WEBHOOK_SECRET);
  vi.stubEnv("SITE_URL", "https://www.tryscopeify.com");
  stripeState.prices = [];
  stripeState.products = [];
  stripeState.sessionsCreated = [];
  stripeState.subscriptions = new Map();
  stripeState.counter = 0;
});
afterEach(() => vi.unstubAllEnvs());

describe("plan setup", () => {
  test("creates 3 products and 6 prices once, then reuses them", async () => {
    const t = convexTest(schema, modules);
    const first = await t.action(internal.billing.createStripeProducts, {});
    expect(Object.keys(first).sort()).toEqual([
      "scopeify_crew_monthly",
      "scopeify_crew_yearly",
      "scopeify_starter_monthly",
      "scopeify_starter_yearly",
      "scopeify_volume_monthly",
      "scopeify_volume_yearly",
    ]);
    expect(stripeState.products).toHaveLength(3);
    expect(stripeState.prices).toHaveLength(6);
    for (const product of stripeState.products) expect(product.tax_code).toBe("txcd_10103001");

    const byKey = Object.fromEntries(stripeState.prices.map((p) => [p.lookup_key, p]));
    expect(byKey.scopeify_starter_monthly).toMatchObject({ unit_amount: 6500, recurring: { interval: "month" } });
    expect(byKey.scopeify_crew_yearly).toMatchObject({ unit_amount: 89900, recurring: { interval: "year" } });
    expect(byKey.scopeify_volume_yearly).toMatchObject({ unit_amount: 99900 });
    expect(byKey.scopeify_crew_yearly.product).toBe(byKey.scopeify_crew_monthly.product);

    const second = await t.action(internal.billing.createStripeProducts, {});
    expect(second).toEqual(first);
    expect(stripeState.products).toHaveLength(3);
    expect(stripeState.prices).toHaveLength(6);
  });
});

describe("checkout", () => {
  test("requires a signed-in user", async () => {
    const t = convexTest(schema, modules);
    await expect(
      t.action(api.billing.createCheckoutSession, { plan: "crew", period: "yearly" }),
    ).rejects.toThrow(/not_signed_in/);
  });

  test("creates a Managed Payments subscription checkout tied to the Clerk user", async () => {
    const t = convexTest(schema, modules);
    await t.action(internal.billing.createStripeProducts, {});
    const user = t.withIdentity({ subject: "user_abc" });

    const url = await user.action(api.billing.createCheckoutSession, {
      plan: "crew",
      period: "yearly",
      email: "owner@roofco.com",
    });

    expect(url).toBe("https://checkout.stripe.com/c/pay/cs_test_1");
    const params = stripeState.sessionsCreated[0] as Record<string, any>;
    const crewYearly = stripeState.prices.find((p) => p.lookup_key === "scopeify_crew_yearly")!;
    expect(params.line_items).toEqual([{ price: crewYearly.id, quantity: 1 }]);
    expect(params.managed_payments).toEqual({ enabled: true });
    expect(params.mode).toBe("subscription");
    expect(params.client_reference_id).toBe("user_abc");
    expect(params.customer_email).toBe("owner@roofco.com");
    expect(params.subscription_data.metadata).toEqual({
      clerkUserId: "user_abc",
      scopeify_plan: "crew",
      billing_period: "yearly",
    });
    expect(params.success_url).toBe("https://www.tryscopeify.com/dashboard?checkout=success");
    expect(params.cancel_url).toBe("https://www.tryscopeify.com/#pricing");
    for (const banned of ["automatic_tax", "tax_id_collection", "payment_method_types", "invoice_creation"]) {
      expect(params).not.toHaveProperty(banned);
    }
  });

  test("rejects unknown plans and missing prices", async () => {
    const t = convexTest(schema, modules);
    const user = t.withIdentity({ subject: "user_abc" });
    await expect(user.action(api.billing.createCheckoutSession, { plan: "gold", period: "yearly" })).rejects.toThrow(
      /unknown_plan/,
    );
    await expect(user.action(api.billing.createCheckoutSession, { plan: "crew", period: "yearly" })).rejects.toThrow(
      /plan_not_available/,
    );
  });

  test("refuses a second checkout while a subscription is live", async () => {
    const t = convexTest(schema, modules);
    await t.action(internal.billing.createStripeProducts, {});
    await t.mutation(internal.subscriptions.saveFromStripe, {
      clerkUserId: "user_abc",
      stripeCustomerId: "cus_123",
      stripeSubscriptionId: "sub_123",
      status: "active",
    });
    await expect(
      t.withIdentity({ subject: "user_abc" }).action(api.billing.createCheckoutSession, { plan: "starter", period: "monthly" }),
    ).rejects.toThrow(/already_subscribed/);
    expect(stripeState.sessionsCreated).toHaveLength(0);
  });
});

describe("Stripe webhook", () => {
  test("rejects requests without a valid signature", async () => {
    const t = convexTest(schema, modules);
    const missing = await t.fetch("/stripe/webhook", { method: "POST", body: "{}" });
    expect(missing.status).toBe(400);
    const forged = await t.fetch("/stripe/webhook", {
      method: "POST",
      body: "{}",
      headers: { "stripe-signature": "t=1,v1=forged" },
    });
    expect(forged.status).toBe(400);
  });

  test("checkout.session.completed saves the subscription for that user", async () => {
    const t = convexTest(schema, modules);
    stripeState.subscriptions.set("sub_123", subscription());

    const response = await t.fetch(
      "/stripe/webhook",
      signedWebhook({
        type: "checkout.session.completed",
        data: {
          object: {
            object: "checkout.session",
            id: "cs_test_1",
            mode: "subscription",
            subscription: "sub_123",
            customer: "cus_123",
            client_reference_id: "user_abc",
            customer_details: { email: "Owner@RoofCo.com" },
          },
        },
      }),
    );
    expect(response.status).toBe(200);

    const mine = await t.withIdentity({ subject: "user_abc" }).query(api.subscriptions.mine, {});
    expect(mine).toEqual({
      plan: "crew",
      billingPeriod: "yearly",
      status: "active",
      currentPeriodEnd: 1_800_000_000_000,
      isActive: true,
    });
    const rows = await t.run((ctx) => ctx.db.query("subscriptions").collect());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ email: "owner@roofco.com", stripeCustomerId: "cus_123" });

    // Another user sees nothing.
    expect(await t.withIdentity({ subject: "user_other" }).query(api.subscriptions.mine, {})).toBeNull();
    expect(await t.query(api.subscriptions.mine, {})).toBeNull();
  });

  test("updates and cancellations change status without duplicating rows or losing the email", async () => {
    const t = convexTest(schema, modules);
    stripeState.subscriptions.set("sub_123", subscription());
    await t.fetch(
      "/stripe/webhook",
      signedWebhook({
        type: "checkout.session.completed",
        data: {
          object: {
            object: "checkout.session",
            mode: "subscription",
            subscription: "sub_123",
            customer: "cus_123",
            client_reference_id: "user_abc",
            customer_details: { email: "owner@roofco.com" },
          },
        },
      }),
    );

    // Plan change to Volume monthly.
    await t.fetch(
      "/stripe/webhook",
      signedWebhook({
        type: "customer.subscription.updated",
        data: {
          object: subscription({
            items: { data: [{ current_period_end: 1_900_000_000, price: { lookup_key: "scopeify_volume_monthly" } }] },
          }),
        },
      }),
    );
    let mine = await t.withIdentity({ subject: "user_abc" }).query(api.subscriptions.mine, {});
    expect(mine).toMatchObject({ plan: "volume", billingPeriod: "monthly", isActive: true });

    const cancelled = await t.fetch(
      "/stripe/webhook",
      signedWebhook({ type: "customer.subscription.deleted", data: { object: subscription({ status: "canceled" }) } }),
    );
    expect(cancelled.status).toBe(200);
    mine = await t.withIdentity({ subject: "user_abc" }).query(api.subscriptions.mine, {});
    expect(mine).toMatchObject({ status: "canceled", isActive: false });

    const rows = await t.run((ctx) => ctx.db.query("subscriptions").collect());
    expect(rows).toHaveLength(1);
    expect(rows[0].email).toBe("owner@roofco.com");

    // A cancelled subscription no longer blocks starting a new one.
    expect(
      await t.query(internal.subscriptions.hasLiveSubscription, { clerkUserId: "user_abc" }),
    ).toBe(false);
  });

  test("subscription events that arrive before checkout.session.completed still save", async () => {
    const t = convexTest(schema, modules);
    const response = await t.fetch(
      "/stripe/webhook",
      signedWebhook({ type: "customer.subscription.created", data: { object: subscription() } }),
    );
    expect(response.status).toBe(200);
    const mine = await t.withIdentity({ subject: "user_abc" }).query(api.subscriptions.mine, {});
    expect(mine).toMatchObject({ plan: "crew", status: "active" });
  });

  test("ignores unrelated events", async () => {
    const t = convexTest(schema, modules);
    const response = await t.fetch("/stripe/webhook", signedWebhook({ type: "invoice.paid", data: { object: {} } }));
    expect(response.status).toBe(200);
    expect(await t.run((ctx) => ctx.db.query("subscriptions").collect())).toHaveLength(0);
  });
});

describe("Ivan's Plan (private)", () => {
  test("is created on request as a $5 monthly-only plan with the Starter allowance, and checks out", async () => {
    const t = convexTest(schema, modules);
    const created = await t.action(internal.billing.createStripeProducts, { plan: "ivan" });
    expect(Object.keys(created)).toEqual(["scopeify_ivan_monthly"]);
    expect(stripeState.products).toHaveLength(1);
    expect(stripeState.products[0]).toMatchObject({ name: "Scopeify Ivan's Plan", metadata: { scopeify_plan: "ivan" } });
    expect(stripeState.prices[0]).toMatchObject({ unit_amount: 500, recurring: { interval: "month" } });

    const user = t.withIdentity({ subject: "user_ivan" });
    await user.action(api.billing.createCheckoutSession, { plan: "ivan", period: "monthly" });
    const params = stripeState.sessionsCreated[0] as Record<string, any>;
    expect(params.line_items).toEqual([{ price: created.scopeify_ivan_monthly, quantity: 1 }]);
    expect(params.managed_payments).toEqual({ enabled: true });
    await expect(user.action(api.billing.createCheckoutSession, { plan: "ivan", period: "yearly" })).rejects.toThrow(
      /unknown_plan/,
    );
  });

  test("is not created by the default setup", async () => {
    const t = convexTest(schema, modules);
    const created = await t.action(internal.billing.createStripeProducts, {});
    expect(Object.keys(created)).not.toContain("scopeify_ivan_monthly");
  });
});
