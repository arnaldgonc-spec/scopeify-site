import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import schema from "../convex/schema";
import { api } from "../convex/_generated/api";
import { emptyProfile } from "../lib/starterDefaults";

const modules = import.meta.glob("../convex/**/*.ts");
const jpeg = () => new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: "image/jpeg" });

async function setup() {
  const t = convexTest(schema, modules);
  const a = t.withIdentity({ subject: "user_a" });
  const b = t.withIdentity({ subject: "user_b" });
  for (const [user, name] of [[a, "John's Roofing"], [b, "Other Co"]] as const) {
    const base = emptyProfile();
    await user.mutation(api.companies.save, { ...base, name, inspector: { ...base.inspector, name: "Inspector" } });
  }
  const reportId = await a.mutation(api.reports.create, {});
  return { t, a, b, reportId };
}

describe("photos", () => {
  test("upload, number by order, first photo becomes the cover, reorder and change cover", async () => {
    const { t, a, reportId } = await setup();
    const s1 = await t.run((ctx) => ctx.storage.store(jpeg()));
    const s2 = await t.run((ctx) => ctx.storage.store(jpeg()));
    const p1 = await a.mutation(api.photos.add, { reportId, storageId: s1 });
    const p2 = await a.mutation(api.photos.add, { reportId, storageId: s2 });
    expect((await a.query(api.reports.get, { id: reportId }))?.coverPhotoId).toBe(p1);

    await a.mutation(api.photos.reorder, { reportId, ids: [p2, p1] });
    expect((await a.query(api.photos.list, { reportId })).photos.map((p) => p._id)).toEqual([p2, p1]);

    await a.mutation(api.photos.update, { id: p2, location: "North bay", subject: "Seam", defectId: "d1" });
    await a.mutation(api.photos.update, { id: p2, location: "North bay", subject: "Seam" }); // back to Context
    const [first] = (await a.query(api.photos.list, { reportId })).photos;
    expect(first.location).toBe("North bay");
    expect(first.defectId).toBeUndefined();

    await a.mutation(api.photos.setCover, { id: p2 });
    await a.mutation(api.photos.remove, { id: p2 });
    expect((await a.query(api.reports.get, { id: reportId }))?.coverPhotoId).toBeUndefined();
    expect(await t.run((ctx) => ctx.storage.getUrl(s2))).toBeNull();
  });

  test("a file can only be claimed once, and only images are accepted", async () => {
    const { t, a, b, reportId } = await setup();
    const s1 = await t.run((ctx) => ctx.storage.store(jpeg()));
    await a.mutation(api.photos.add, { reportId, storageId: s1 });
    await expect(a.mutation(api.photos.add, { reportId, storageId: s1 })).rejects.toThrow(/file_not_found/);
    const pdf = await t.run((ctx) => ctx.storage.store(new Blob(["%PDF"], { type: "application/pdf" })));
    await expect(a.mutation(api.photos.add, { reportId, storageId: pdf })).rejects.toThrow(/invalid_photo/);

    const otherReport = await b.mutation(api.reports.create, {});
    const s2 = await t.run((ctx) => ctx.storage.store(jpeg()));
    await expect(b.mutation(api.photos.add, { reportId, storageId: s2 })).rejects.toThrow(/report_not_found/);
    await expect(b.query(api.photos.list, { reportId })).rejects.toThrow(/report_not_found/);
    const [photo] = (await a.query(api.photos.list, { reportId })).photos;
    await expect(b.mutation(api.photos.remove, { id: photo._id })).rejects.toThrow(/photo_not_found/);
    await expect(b.mutation(api.photos.setMapImage, { reportId: otherReport, storageId: s1 })).rejects.toThrow(/file_not_found/);
  });

  test("deleting a report removes its photos, map image and files; duplicating copies no photos", async () => {
    const { t, a, reportId } = await setup();
    const s1 = await t.run((ctx) => ctx.storage.store(jpeg()));
    const map = await t.run((ctx) => ctx.storage.store(jpeg()));
    await a.mutation(api.photos.add, { reportId, storageId: s1 });
    await a.mutation(api.photos.setMapImage, { reportId, storageId: map });

    const copy = await a.mutation(api.reports.duplicate, { id: reportId });
    expect((await a.query(api.reports.get, { id: copy }))?.coverPhotoId).toBeUndefined();
    expect((await a.query(api.photos.list, { reportId: copy })).photos).toHaveLength(0);

    await a.mutation(api.reports.remove, { id: reportId });
    expect(await t.run((ctx) => ctx.db.query("photos").collect())).toHaveLength(0);
    expect(await t.run((ctx) => ctx.storage.getUrl(s1))).toBeNull();
    expect(await t.run((ctx) => ctx.storage.getUrl(map))).toBeNull();
  });

  test("report validation: amounts, percentages and map markers", async () => {
    const { a, reportId } = await setup();
    const item = { id: "l1", title: "Tear-off", description: "", quantity: "1 LS", resolvesDefectIds: [] };
    await expect(a.mutation(api.reports.update, { id: reportId, patch: { lineItems: [{ ...item, amountCents: -1 }] } })).rejects.toThrow(/invalid_amount/);
    await expect(a.mutation(api.reports.update, { id: reportId, patch: { lineItems: [{ ...item, amountCents: 10.5 }] } })).rejects.toThrow(/invalid_amount/);
    await expect(
      a.mutation(api.reports.update, { id: reportId, patch: { paymentTerms: { depositPct: 130, depositNote: "", progressNote: "", finalNote: "" } } }),
    ).rejects.toThrow(/invalid_percent/);
    await expect(
      a.mutation(api.reports.update, { id: reportId, patch: { roofMap: { northArrow: true, caption: "", markers: [{ id: "m", type: "drain", x: 120, y: 5, label: "" }] } } }),
    ).rejects.toThrow(/invalid_marker/);
  });

  test("new reports are prefilled with the assessment rows, warranty and terms", async () => {
    const { a, reportId } = await setup();
    const report = await a.query(api.reports.get, { id: reportId });
    expect(report?.assessment?.length).toBeGreaterThan(20);
    expect(report?.paymentTerms).toMatchObject({ depositPct: 30, progressPct: 40, finalPct: 30 });
    expect(report?.terms?.acceptance).toMatch(/By signing below/);
    expect(report?.warranty?.manufacturer.years).toBe(10);
  });
});
