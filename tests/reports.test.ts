import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import schema from "../convex/schema";
import { api } from "../convex/_generated/api";
import { DEFAULT_FACTORS, emptyProfile } from "../lib/starterDefaults";

const modules = import.meta.glob("../convex/**/*.ts");
const YEAR = new Date().getUTCFullYear();

async function setup() {
  const t = convexTest(schema, modules);
  const a = t.withIdentity({ subject: "user_a" });
  const b = t.withIdentity({ subject: "user_b" });
  for (const [user, name] of [[a, "John's Roofing"], [b, "Other Co"]] as const) {
    const base = emptyProfile();
    await user.mutation(api.companies.save, {
      ...base,
      name,
      license: { number: "IL RC-104-018872", expiry: "03/31/2028" },
      inspector: { ...base.inspector, name: "John Doe", title: "Inspector" },
    });
  }
  return { t, a, b };
}

describe("report drafts", () => {
  test("create needs sign-in and a company profile", async () => {
    const t = convexTest(schema, modules);
    await expect(t.mutation(api.reports.create, {})).rejects.toThrow(/not_signed_in/);
    await expect(t.withIdentity({ subject: "user_x" }).mutation(api.reports.create, {})).rejects.toThrow(/profile_required/);
  });

  test("create numbers drafts per company and prefills from the profile", async () => {
    const { a, b } = await setup();
    const first = await a.mutation(api.reports.create, {});
    const second = await a.mutation(api.reports.create, {});
    const other = await b.mutation(api.reports.create, {});

    const report = await a.query(api.reports.get, { id: first });
    expect(report).toMatchObject({ reportNumber: `SCO-${YEAR}-0001`, status: "draft", validDays: 30 });
    expect(report?.inspector).toMatchObject({ name: "John Doe", license: { number: "IL RC-104-018872" } });
    expect(report?.instruction?.methodology).toBe(emptyProfile().defaults.methodology);
    expect(report?.rating?.factors).toEqual(DEFAULT_FACTORS);
    expect((await a.query(api.reports.get, { id: second }))?.reportNumber).toBe(`SCO-${YEAR}-0002`);
    expect((await b.query(api.reports.get, { id: other }))?.reportNumber).toBe(`SCO-${YEAR}-0001`);
  });

  test("autosave patches sections and validates ranges", async () => {
    const { a } = await setup();
    const id = await a.mutation(api.reports.create, {});
    await a.mutation(api.reports.update, {
      id,
      patch: { client: { company: "Lakeview Industrial Park LLC", contactName: "", role: "", phone: "", email: "" } },
    });
    await a.mutation(api.reports.update, { id, patch: { roof: { system: "Ballasted EPDM", areaSqft: 42800 } } });
    const report = await a.query(api.reports.get, { id });
    expect(report?.client?.company).toBe("Lakeview Industrial Park LLC");
    expect(report?.roof).toEqual({ system: "Ballasted EPDM", areaSqft: 42800 });

    const badScore = DEFAULT_FACTORS.map((f) => ({ ...f, score: 11 }));
    await expect(a.mutation(api.reports.update, { id, patch: { rating: { factors: badScore } } })).rejects.toThrow(/invalid_score/);
    const badWeight = DEFAULT_FACTORS.map((f) => ({ ...f, weightPct: 12.5 }));
    await expect(a.mutation(api.reports.update, { id, patch: { rating: { factors: badWeight } } })).rejects.toThrow(/invalid_weight/);
    await expect(a.mutation(api.reports.update, { id, patch: { validDays: 0 } })).rejects.toThrow(/invalid_valid_days/);
  });

  test("users can't read, edit, delete or duplicate another user's report", async () => {
    const { a, b } = await setup();
    const id = await a.mutation(api.reports.create, {});
    expect(await b.query(api.reports.get, { id })).toBeNull();
    expect(await a.query(api.reports.get, { id: "not-a-real-id" })).toBeNull();
    expect(await b.query(api.reports.list, {})).toEqual([]);
    await expect(b.mutation(api.reports.update, { id, patch: { validDays: 10 } })).rejects.toThrow(/report_not_found/);
    await expect(b.mutation(api.reports.remove, { id })).rejects.toThrow(/report_not_found/);
    await expect(b.mutation(api.reports.duplicate, { id })).rejects.toThrow(/report_not_found/);
    expect((await a.query(api.reports.get, { id }))?.validDays).toBe(30);
  });

  test("list shows only the caller's reports, newest edit first", async () => {
    const { a, b } = await setup();
    const first = await a.mutation(api.reports.create, {});
    const second = await a.mutation(api.reports.create, {});
    await b.mutation(api.reports.create, {});
    await a.mutation(api.reports.update, {
      id: first,
      patch: { property: { address: "4400 N Ravenswood Ave", city: "Chicago", state: "IL", zip: "60640" } },
    });
    const list = await a.query(api.reports.list, {});
    expect(list.map((r) => r._id)).toEqual([first, second]);
    expect(list[0]).toMatchObject({ property: "4400 N Ravenswood Ave", status: "draft" });
  });

  test("duplicate copies content as a new draft without generation history; remove deletes", async () => {
    const { t, a } = await setup();
    const id = await a.mutation(api.reports.create, {});
    await a.mutation(api.reports.update, { id, patch: { roof: { system: "TPO", areaSqft: 1000 } } });
    await t.run((ctx) => ctx.db.patch(id, { status: "generated", firstGeneratedAt: 1, generatedAt: 2 }));

    const copyId = await a.mutation(api.reports.duplicate, { id });
    const copy = await a.query(api.reports.get, { id: copyId });
    expect(copy).toMatchObject({ status: "draft", roof: { system: "TPO", areaSqft: 1000 }, reportNumber: `SCO-${YEAR}-0002` });
    expect(copy?.firstGeneratedAt).toBeUndefined();
    expect(copy?.generatedAt).toBeUndefined();

    await a.mutation(api.reports.remove, { id });
    expect(await a.query(api.reports.get, { id })).toBeNull();
    expect(await a.query(api.reports.list, {})).toHaveLength(1);
  });
});
