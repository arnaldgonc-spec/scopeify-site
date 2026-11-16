import { describe, expect, test } from "vitest";
import {
  computeRating,
  countBy,
  defectRefs,
  factorWeighted,
  formatCents,
  formatRating,
  ratingBand,
  sumCents,
  weightsTotal,
  scopeByPriority,
  paymentTermsTotal,
  citedReferences,
  PRIORITIES,
} from "../lib/report/derive";
import { DEFAULT_FACTORS } from "../lib/starterDefaults";

const scored = (scores: number[]) => DEFAULT_FACTORS.map((f, i) => ({ ...f, score: scores[i] }));

describe("condition rating", () => {
  test("default factors are the six from Appendix B and total 100%", () => {
    expect(DEFAULT_FACTORS.map((f) => f.weightPct)).toEqual([25, 25, 15, 15, 10, 10]);
    expect(weightsTotal(DEFAULT_FACTORS)).toBe(100);
  });

  test("rating is the weighted total rounded to the nearest 0.5", () => {
    // Reference sample scores: 2, 1, 2, 2, 1, 3 → weighted 1.75 → 2 (not the sample's 2.5).
    expect(computeRating(scored([2, 1, 2, 2, 1, 3]))).toMatchObject({ weighted: 1.75, rating: 2 });
    expect(computeRating(scored([8, 8, 8, 8, 8, 8]))).toMatchObject({ weighted: 8, rating: 8 });
    expect(computeRating(scored([7, 7, 8, 8, 6, 6]))?.rating).toBe(7); // 7.1
    expect(computeRating(scored([7, 8, 7, 8, 7, 8]))?.rating).toBe(7.5); // 7.5
    expect(computeRating(scored([10, 10, 10, 10, 10, 10]))?.rating).toBe(10);
    expect(computeRating(scored([0, 0, 0, 0, 0, 0]))?.rating).toBe(0);
  });

  test("ties at .25 and .75 round up", () => {
    expect(computeRating([{ weightPct: 100, score: 6.25 }])?.rating).toBe(6.5);
    expect(computeRating([{ weightPct: 100, score: 6.75 }])?.rating).toBe(7);
  });

  test("is null until every factor is scored 0–10 and weights total 100", () => {
    expect(computeRating(scored([2, 1, 2, 2, 1]))).toBeNull();
    expect(computeRating(scored([2, 1, 2, 2, 1, 11]))).toBeNull();
    expect(computeRating([{ weightPct: 90, score: 5 }])).toBeNull();
    expect(computeRating([])).toBeNull();
  });

  test("per-factor weighted contribution", () => {
    expect(factorWeighted({ weightPct: 25, score: 2 })).toBe(0.5);
    expect(factorWeighted({ weightPct: 15, score: 3 })).toBe(0.45);
    expect(factorWeighted({ weightPct: 15 })).toBeNull();
  });

  test("bands", () => {
    expect(ratingBand(10).label).toBe("Excellent");
    expect(ratingBand(9).label).toBe("Excellent");
    expect(ratingBand(8.5).label).toBe("Good");
    expect(ratingBand(7).label).toBe("Good");
    expect(ratingBand(6.5).label).toBe("Fair");
    expect(ratingBand(5).label).toBe("Fair");
    expect(ratingBand(4.5).label).toBe("Marginal");
    expect(ratingBand(3).label).toBe("Marginal");
    expect(ratingBand(2.5).label).toBe("Poor");
    expect(ratingBand(0).label).toBe("Poor");
    expect(formatRating(2.5)).toBe("2.5");
    expect(formatRating(2)).toBe("2");
  });
});

describe("defect numbering and counts", () => {
  test("D refs follow priority order, then user order", () => {
    const refs = defectRefs([
      { id: "a", priority: "P3", sortOrder: 0 },
      { id: "b", priority: "P1", sortOrder: 5 },
      { id: "c", priority: "P1", sortOrder: 2 },
      { id: "d", priority: "P4", sortOrder: 1 },
      { id: "e", priority: "P2", sortOrder: 9 },
    ]);
    expect(Object.fromEntries(refs)).toEqual({ c: "D-01", b: "D-02", e: "D-03", a: "D-04", d: "D-05" });
  });

  test("counts include zero for unused keys", () => {
    expect(countBy(["P1", "P1", "P3"], PRIORITIES)).toEqual({ P1: 2, P2: 0, P3: 1, P4: 0 });
  });
});

describe("money", () => {
  test("sums integer cents, treating missing amounts as zero", () => {
    expect(sumCents([4_130_000, 385_000, undefined, 790_000])).toBe(5_305_000);
    expect(sumCents([])).toBe(0);
  });

  test("formats whole dollars without cents and keeps cents when present", () => {
    expect(formatCents(11_350_000)).toBe("$113,500");
    expect(formatCents(123_456)).toBe("$1,234.56");
    expect(formatCents(0)).toBe("$0");
  });
});

describe("scope of works, payment terms and citations", () => {
  const defects = [
    { id: "a", priority: "P2" as const, sortOrder: 1, indicativeCostCents: 100_00, referenceIds: ["x"] },
    { id: "b", priority: "P1" as const, sortOrder: 2, indicativeCostCents: 250_00, referenceIds: ["x", "y"] },
    { id: "c", priority: "P2" as const, sortOrder: 3, indicativeCostCents: 999_00, includedInDefectId: "b", referenceIds: [] },
  ];
  const refs = defectRefs(defects);

  test("groups by priority with subtotals; 'included in' lines carry no cost", () => {
    const groups = scopeByPriority(defects, refs);
    expect(groups.map((g) => [g.priority, g.rows.map((r) => refs.get(r.id)), g.subtotal])).toEqual([
      ["P1", ["D-01"], 250_00],
      ["P2", ["D-02", "D-03"], 100_00],
    ]);
  });

  test("payment terms total", () => {
    expect(paymentTermsTotal({ depositPct: 30, progressPct: 40, finalPct: 30 })).toBe(100);
    expect(paymentTermsTotal({ depositPct: 50 })).toBe(50);
  });

  test("Appendix A lists only cited references, with the D refs that cite them", () => {
    const library = [{ id: "x" }, { id: "y" }, { id: "z" }, { id: "w" }];
    expect(citedReferences(library, defects, refs, ["z"])).toEqual([
      { reference: { id: "x" }, appliedTo: "D-01, D-02" },
      { reference: { id: "y" }, appliedTo: "D-01" },
      { reference: { id: "z" }, appliedTo: "Preliminary assessment" },
    ]);
  });
});
