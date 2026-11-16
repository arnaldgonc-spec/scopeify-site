// npm run render:fixture → out/lakeview.pdf (+ out/lakeview.html), to compare with
// docs/reference/inspection-report-reference-new-logo.pdf.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { LAKEVIEW_COMPANY, LAKEVIEW_REPORT, lakeviewPhotos } from "../lib/report/fixtures/lakeview";
import { renderReportHtml } from "../lib/report/render";
import { fontCss, htmlToPdf, pagedScript } from "../lib/report/pdf";

const dataUrl = (file: string, type: string) => `data:${type};base64,${readFileSync(new URL(`../lib/report/fixtures/${file}`, import.meta.url)).toString("base64")}`;

const html = renderReportHtml(
  {
    report: LAKEVIEW_REPORT,
    company: LAKEVIEW_COMPANY,
    logoUrl: null,
    photos: lakeviewPhotos(dataUrl("sample-roof.jpg", "image/jpeg")),
    mapUrl: dataUrl("sample-roof-plan.png", "image/png"),
  },
  { fontCss: fontCss(), pagedScript: pagedScript(), allowedImageOrigins: [] },
);
mkdirSync("out", { recursive: true });
writeFileSync("out/lakeview.html", html);
const started = Date.now();
const pdf = await htmlToPdf(html);
writeFileSync("out/lakeview.pdf", pdf);
console.log(`out/lakeview.pdf written (${(pdf.length / 1024).toFixed(0)} KB, ${Date.now() - started} ms)`);
