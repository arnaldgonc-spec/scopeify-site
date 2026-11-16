import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import schema from "../convex/schema";
import { api } from "../convex/_generated/api";
import { STARTER_DEFAULTS, emptyProfile } from "../lib/starterDefaults";

const modules = import.meta.glob("../convex/**/*.ts");

function profile(overrides: Partial<ReturnType<typeof emptyProfile>> = {}) {
  const base = emptyProfile();
  return { ...base, name: "John's Roofing", inspector: { ...base.inspector, name: "John Doe" }, ...overrides };
}

function storeFile(t: ReturnType<typeof convexTest>, type: string, bytes = 100) {
  return t.run((ctx) => ctx.storage.store(new Blob([new Uint8Array(bytes)], { type })));
}

describe("company profile", () => {
  test("is null before onboarding and for signed-out callers", async () => {
    const t = convexTest(schema, modules);
    expect(await t.query(api.companies.mine, {})).toBeNull();
    expect(await t.withIdentity({ subject: "user_a" }).query(api.companies.mine, {})).toBeNull();
  });

  test("save creates, then updates, the caller's own profile", async () => {
    const t = convexTest(schema, modules);
    const a = t.withIdentity({ subject: "user_a" });
    const id = await a.mutation(api.companies.save, profile());
    const created = await a.query(api.companies.mine, {});
    expect(created).toMatchObject({ _id: id, clerkUserId: "user_a", name: "John's Roofing", nextReportNumber: 1 });
    expect(created?.defaults).toEqual(STARTER_DEFAULTS);

    const again = await a.mutation(api.companies.save, profile({ phone: "(312) 555-0148" }));
    expect(again).toBe(id);
    expect((await a.query(api.companies.mine, {}))?.phone).toBe("(312) 555-0148");
    expect(await t.run((ctx) => ctx.db.query("companies").collect())).toHaveLength(1);
  });

  test("requires sign-in, a company name and an inspector name", async () => {
    const t = convexTest(schema, modules);
    await expect(t.mutation(api.companies.save, profile())).rejects.toThrow(/not_signed_in/);
    const a = t.withIdentity({ subject: "user_a" });
    await expect(a.mutation(api.companies.save, profile({ name: "  " }))).rejects.toThrow(/company_name_required/);
    const noInspector = profile();
    await expect(
      a.mutation(api.companies.save, { ...noInspector, inspector: { ...noInspector.inspector, name: "" } }),
    ).rejects.toThrow(/inspector_name_required/);
    await expect(a.mutation(api.companies.save, profile({ inBusinessSince: 3000 }))).rejects.toThrow(/invalid_year/);
  });

  test("users only ever see and change their own profile", async () => {
    const t = convexTest(schema, modules);
    const a = t.withIdentity({ subject: "user_a" });
    const b = t.withIdentity({ subject: "user_b" });
    await a.mutation(api.companies.save, profile());
    expect(await b.query(api.companies.mine, {})).toBeNull();

    await b.mutation(api.companies.save, profile({ name: "Other Co" }));
    expect((await a.query(api.companies.mine, {}))?.name).toBe("John's Roofing");
    expect((await b.query(api.companies.mine, {}))?.name).toBe("Other Co");
  });
});

describe("company logo", () => {
  test("needs a profile and a valid image, and replacing it deletes the old file", async () => {
    const t = convexTest(schema, modules);
    const a = t.withIdentity({ subject: "user_a" });
    const first = await storeFile(t, "image/png");
    await expect(a.mutation(api.companies.setLogo, { storageId: first })).rejects.toThrow(/profile_required/);

    await a.mutation(api.companies.save, profile());
    await a.mutation(api.companies.setLogo, { storageId: first });
    expect((await a.query(api.companies.mine, {}))?.logoUrl).toEqual(expect.any(String));

    const second = await storeFile(t, "image/jpeg");
    await a.mutation(api.companies.setLogo, { storageId: second });
    expect(await t.run((ctx) => ctx.storage.getUrl(first))).toBeNull();

    const pdf = await storeFile(t, "application/pdf");
    await expect(a.mutation(api.companies.setLogo, { storageId: pdf })).rejects.toThrow(/invalid_logo/);

    const huge = await storeFile(t, "image/png", 3 * 1024 * 1024);
    await expect(a.mutation(api.companies.setLogo, { storageId: huge })).rejects.toThrow(/invalid_logo/);

    await a.mutation(api.companies.removeLogo, {});
    expect((await a.query(api.companies.mine, {}))?.logoUrl).toBeNull();
    expect(await t.run((ctx) => ctx.storage.getUrl(second))).toBeNull();
  });

  test("a user cannot claim another user's logo file", async () => {
    const t = convexTest(schema, modules);
    const a = t.withIdentity({ subject: "user_a" });
    const b = t.withIdentity({ subject: "user_b" });
    await a.mutation(api.companies.save, profile());
    await b.mutation(api.companies.save, profile({ name: "Other Co" }));
    const logo = await storeFile(t, "image/png");
    await a.mutation(api.companies.setLogo, { storageId: logo });

    await expect(b.mutation(api.companies.setLogo, { storageId: logo })).rejects.toThrow(/file_not_found/);
    expect((await b.query(api.companies.mine, {}))?.logoUrl).toBeNull();
    expect((await a.query(api.companies.mine, {}))?.logoUrl).toEqual(expect.any(String));
  });

  test("upload URLs require sign-in", async () => {
    const t = convexTest(schema, modules);
    await expect(t.mutation(api.companies.generateLogoUploadUrl, {})).rejects.toThrow(/not_signed_in/);
  });
});
