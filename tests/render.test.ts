import { describe, expect, test } from "vitest";
import { renderReportHtml, type CompanyData, type ReportData } from "../lib/report/render";
import { esc, safeImageUrl } from "../lib/report/escape";
import { LAKEVIEW_COMPANY, LAKEVIEW_REPORT, lakeviewPhotos } from "../lib/report/fixtures/lakeview";
import { emptyProfile } from "../lib/starterDefaults";

const OPTIONS = { fontCss: "", pagedScript: null, allowedImageOrigins: ["https://happy-otter-123.convex.cloud"] };

// Only the fields that are required to generate.
function minimal(): { report: ReportData; company: CompanyData } {
  const base = emptyProfile();
  return {
    company: { ...base, name: "Acme Roofing", inspector: { ...base.inspector, name: "Ann Lee" }, defaults: { ...base.defaults, terms: { useOfReport: "", pricingAndWorks: "", notIncluded: "", acceptance: "" } } },
    report: {
      reportNumber: "SCO-2026-0001",
      client: { company: "Client Co", contactName: "", role: "", phone: "", email: "" },
      property: { address: "1 Main St", city: "", state: "", zip: "" },
      instruction: {
        ...LAKEVIEW_REPORT.instruction!,
        instructedBy: { name: "", role: "", company: "" },
        instructionDate: "", instructionNote: "", inspectionDate: "2026-07-28", inspectionNote: "",
        rainfall: "", rainfallNote: "", areasSurveyed: "", areasNote: "", occupancy: "", occupancyNote: "",
        background: "", backgroundBullets: [], agreedScope: [], methodology: "", limitations: [], disclosure: "",
      },
      roof: { system: "TPO", areaSqft: 1000 },
      rating: LAKEVIEW_REPORT.rating,
    },
  };
}

describe("renderReportHtml", () => {
  test("renders the Lakeview fixture with the corrected rating everywhere", () => {
    const html = renderReportHtml({ report: LAKEVIEW_REPORT, company: LAKEVIEW_COMPANY, logoUrl: null }, OPTIONS);
    expect(html).toContain("Lakeview Industrial Park LLC");
    expect(html).toContain("Condition 2 / 10");
    expect(html).toContain("1.75");
    expect(html).not.toContain("2.5 / 10");
    expect(html).toContain("Section 01");
    expect(html).toContain("Section 02");
  });

  test("the full fixture renders every section of the reference in order, with derived totals", () => {
    const photos = lakeviewPhotos("https://happy-otter-123.convex.cloud/api/storage/photo");
    const html = renderReportHtml(
      { report: LAKEVIEW_REPORT, company: LAKEVIEW_COMPANY, logoUrl: null, photos, mapUrl: "https://happy-otter-123.convex.cloud/api/storage/map" },
      OPTIONS,
    );
    const order = ["Preliminary Assessment", "Annotated Roof Map", "Defect Register", "Site Context", "Prioritised Scope of Works", "Remediation Options",
      "Investment — Recommended Scope", "Warranty &amp; Credentials", "Conclusion &amp; Next Steps", "Codes &amp; Standards Cited", "Photographic Index", "Photographic Plates", "Terms, Conditions"];
    const positions = order.map((title) => html.search(new RegExp(`<h1 class="(title|plates-title)">${title.replace(/[$()]/g, "\$&")}`)));
    expect(positions.every((p) => p > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    for (const text of ["$68,700", "$34,600", "$3,850", "$5,300", "$113,500", "Incl. D-01", "D-14", "Section 10", "Appendix D"]) expect(html).toContain(text);
    expect(html.match(/class="defect"/g)).toHaveLength(14);
    expect(html.match(/class="plate"/g)).toHaveLength(22);
  });

  test("a minimal report renders without empty sections or headings", () => {
    const { report, company } = minimal();
    const html = renderReportHtml({ report, company, logoUrl: null }, OPTIONS);
    for (const absent of [">Defect Register<", ">Photographic Index<", "Scope of Works<", ">Investment —", ">Remediation Options<", ">Codes &amp; Standards Cited<", ">Methodology</h2>", "Limitations &amp;", "Disclosure of interest", "Agreed Scope", "Reason for Inspection", "Terms, Conditions", "Date of instruction"]) {
      expect(html).not.toContain(absent);
    }
    expect(html).toContain("Section 01");
    expect(html).toContain("Section 02");
    expect(html).toContain("Appendix A"); // rating methodology becomes Appendix A when nothing precedes it
    expect(html).not.toContain("Appendix B");
  });

  test("all user text is escaped, including inside the page-frame script", () => {
    const { report, company } = minimal();
    const evil = `<img src=x onerror=alert(1)></script><script>alert(2)</script>`;
    const defects = [{ ...LAKEVIEW_REPORT.defects![0], title: evil, observation: evil, worksRequired: evil, quantities: [{ item: evil, qty: evil, unit: evil }] }];
    const html = renderReportHtml(
      {
        report: { ...report, client: { ...report.client!, company: evil }, defects, lineItems: [{ id: "l", title: evil, description: evil, quantity: evil, resolvesDefectIds: [], amountCents: 1 }] },
        company: { ...company, name: evil },
        logoUrl: null,
        photos: [{ _id: "p", url: "https://happy-otter-123.convex.cloud/x", location: evil, subject: evil, defectId: defects[0].id }],
      },
      { ...OPTIONS, pagedScript: "/* paged */" },
    );
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<script>alert(2)");
    expect(html.match(/<\/script>/g)).toHaveLength(2); // only our own two script tags close
  });

  test("only images from our own Convex deployment are used", () => {
    const { report, company } = minimal();
    const ok = renderReportHtml({ report, company, logoUrl: "https://happy-otter-123.convex.cloud/api/storage/abc" }, OPTIONS);
    expect(ok).toContain("https://happy-otter-123.convex.cloud/api/storage/abc");
    const bad = renderReportHtml({ report, company, logoUrl: "https://evil.example/x.png" }, OPTIONS);
    expect(bad).not.toContain("evil.example");
    expect(safeImageUrl("javascript:alert(1)", OPTIONS.allowedImageOrigins)).toBeNull();
    expect(esc(`"'<>&`)).toBe("&quot;&#39;&lt;&gt;&amp;");
  });
});
