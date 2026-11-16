import { convexTest } from "convex-test";
import { afterEach, describe, expect, test, vi } from "vitest";
import schema from "../convex/schema";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { DEFAULT_FACTORS, emptyProfile } from "../lib/starterDefaults";
import { LAKEVIEW_DEFECTS } from "../lib/report/fixtures/lakeview-findings";

const modules = import.meta.glob("../convex/**/*.ts");

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

async function setup({ plan = "starter" as string | null } = {}) {
  const t = convexTest(schema, modules);
  const a = t.withIdentity({ subject: "user_a" });
  const base = emptyProfile();
  await a.mutation(api.companies.save, { ...base, name: "John's Roofing", inspector: { ...base.inspector, name: "John Doe" } });
  if (plan) {
    await t.run((ctx) =>
      ctx.db.insert("subscriptions", {
        clerkUserId: "user_a",
        stripeCustomerId: "cus_1",
        stripeSubscriptionId: "sub_1",
        plan,
        billingPeriod: "monthly",
        status: "active",
      }),
    );
  }
  return { t, a };
}

// A report with every field that is required to generate.
async function completeReport(a: Awaited<ReturnType<typeof setup>>["a"]): Promise<Id<"reports">> {
  const id = await a.mutation(api.reports.create, {});
  const report = await a.query(api.reports.get, { id });
  await a.mutation(api.reports.update, {
    id,
    patch: {
      client: { company: "Lakeview Industrial Park LLC", contactName: "", role: "", phone: "", email: "" },
      property: { address: "4400 N Ravenswood Ave", city: "Chicago", state: "IL", zip: "60640" },
      instruction: { ...report!.instruction!, inspectionDate: "2026-07-28" },
      roof: { system: "Ballasted EPDM", areaSqft: 42800 },
      rating: { factors: DEFAULT_FACTORS.map((f) => ({ ...f, score: 2 })) },
      defects: [LAKEVIEW_DEFECTS[0]],
    },
  });
  return id;
}

describe("plan allowance", () => {
  test("first generation counts once; regenerating does not count again", async () => {
    const { a } = await setup();
    const id = await completeReport(a);
    await a.mutation(api.generation.markGenerated, { id });
    await a.mutation(api.generation.markGenerated, { id });
    expect(await a.query(api.generation.usage, {})).toEqual({ used: 1, allowance: 10, unlimited: false });
  });

  test("blocks a new report once the monthly allowance is used, but still allows regenerating", async () => {
    const { t, a } = await setup();
    const ids: Id<"reports">[] = [];
    for (let i = 0; i < 11; i++) ids.push(await completeReport(a));
    for (const id of ids.slice(0, 10)) await a.mutation(api.generation.markGenerated, { id });
    await expect(a.mutation(api.generation.markGenerated, { id: ids[10] })).rejects.toThrow(/limit_reached/);
    await a.mutation(api.generation.markGenerated, { id: ids[0] });
    expect((await t.run((ctx) => ctx.db.get(ids[10])))?.firstGeneratedAt).toBeUndefined();
  });

  test("the allowance resets each calendar month (UTC)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-31T23:30:00Z"));
    const { a } = await setup();
    const july = await completeReport(a);
    await a.mutation(api.generation.markGenerated, { id: july });
    expect((await a.query(api.generation.usage, {}))?.used).toBe(1);

    vi.setSystemTime(new Date("2026-08-01T00:30:00Z"));
    expect((await a.query(api.generation.usage, {}))?.used).toBe(0);
  });

  test("no live subscription → blocked", async () => {
    const { a } = await setup({ plan: null });
    const id = await completeReport(a);
    await expect(a.mutation(api.generation.markGenerated, { id })).rejects.toThrow(/no_subscription/);
    expect(await a.query(api.generation.usage, {})).toEqual({ used: 0, allowance: null, unlimited: false });
  });

  test("missing required fields block generation and are listed", async () => {
    const { a } = await setup();
    const id = await a.mutation(api.reports.create, {});
    await expect(a.mutation(api.generation.markGenerated, { id })).rejects.toThrow(/incomplete:.*Client company.*Condition rating.*At least one defect/);
  });

  test("another user can't generate, render or attach a PDF to the report", async () => {
    const { t, a } = await setup();
    const id = await completeReport(a);
    const b = t.withIdentity({ subject: "user_b" });
    await expect(b.mutation(api.generation.markGenerated, { id })).rejects.toThrow(/report_not_found/);
    await expect(b.query(api.generation.renderData, { id })).rejects.toThrow(/report_not_found/);
    const pdf = await t.run((ctx) => ctx.storage.store(new Blob(["%PDF"], { type: "application/pdf" })));
    await expect(b.mutation(api.generation.savePdf, { id, storageId: pdf })).rejects.toThrow(/report_not_found/);
  });
});

describe("unlimited test accounts", () => {
  test("listed user ID or verified email skips the paywall and the limit; unverified email does not", async () => {
    vi.stubEnv("UNLIMITED_USERS", "owner@example.com, user_a");
    const { t, a } = await setup({ plan: null });
    for (let i = 0; i < 12; i++) await a.mutation(api.generation.markGenerated, { id: await completeReport(a) });
    expect(await a.query(api.generation.usage, {})).toEqual({ used: 12, allowance: null, unlimited: true });
    expect((await a.query(api.subscriptions.mine, {}))?.isActive).toBe(true);

    vi.stubEnv("UNLIMITED_USERS", "owner@example.com");
    const verified = t.withIdentity({ subject: "user_a", email: "Owner@Example.com", emailVerified: true });
    expect((await verified.query(api.generation.usage, {}))?.unlimited).toBe(true);
    const unverified = t.withIdentity({ subject: "user_a", email: "owner@example.com", emailVerified: false });
    expect((await unverified.query(api.generation.usage, {}))?.unlimited).toBe(false);
    expect(await unverified.query(api.subscriptions.mine, {})).toBeNull();
  });
});

describe("stored PDFs", () => {
  test("savePdf stores the PDF, replaces the old one, and it is served until the next edit", async () => {
    const { t, a } = await setup();
    const id = await completeReport(a);
    const first = await t.run((ctx) => ctx.storage.store(new Blob(["%PDF-1"], { type: "application/pdf" })));
    await expect(a.mutation(api.generation.savePdf, { id, storageId: first })).rejects.toThrow(/not_generated/);

    await a.mutation(api.generation.markGenerated, { id });
    await a.mutation(api.generation.savePdf, { id, storageId: first });
    expect((await a.query(api.generation.renderData, { id })).pdfUrl).toEqual(expect.any(String));
    expect((await a.query(api.reports.get, { id }))?.status).toBe("generated");

    const second = await t.run((ctx) => ctx.storage.store(new Blob(["%PDF-2"], { type: "application/pdf" })));
    await a.mutation(api.generation.savePdf, { id, storageId: second });
    expect(await t.run((ctx) => ctx.storage.getUrl(first))).toBeNull();

    await new Promise((r) => setTimeout(r, 2));
    await a.mutation(api.reports.update, { id, patch: { validDays: 45 } });
    expect((await a.query(api.generation.renderData, { id })).pdfUrl).toBeNull();

    const notPdf = await t.run((ctx) => ctx.storage.store(new Blob(["x"], { type: "image/png" })));
    await expect(a.mutation(api.generation.savePdf, { id, storageId: notPdf })).rejects.toThrow(/invalid_pdf/);

    await a.mutation(api.reports.remove, { id });
    expect(await t.run((ctx) => ctx.storage.getUrl(second))).toBeNull();
  });
});
