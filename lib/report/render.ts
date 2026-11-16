import { buildContents } from "./derive";
import { esc } from "./escape";
import { REPORT_CSS } from "./styles";
import { SCOPEIFY_LOGO_WHITE } from "./brand";
import { buildCtx, type CompanyData, type Ctx, type RenderInput, type ReportData } from "./context";
import { contentsPage, cover, executiveSummary, instruction } from "./pages/front";
import { assessment, defectRegister, roofMap, scopeOfWorks } from "./pages/findings";
import { conclusion, investment, remediationOptions, warrantyAndCredentials } from "./pages/commercial";
import { backPage, codesAppendix, photoIndex, photoPlates, ratingAppendix, termsAppendix } from "./pages/appendices";

export type { CompanyData, RenderInput, ReportData } from "./context";

export interface RenderOptions {
  fontCss: string; // @font-face rules with the fonts inlined (never fetched at render time)
  pagedScript: string | null; // Paged.js polyfill source; null renders the flat document (tests)
  allowedImageOrigins: readonly string[];
}

type Page = { key: string; title: string; present: boolean; render: (ctx: Ctx, entry: Ctx["contents"][number]) => string };

// Sections and appendices in report order; absent ones are left out and the rest renumbered without gaps.
function plan(ctx: Omit<Ctx, "contents" | "sectionNo">): { sections: Page[]; appendices: Page[] } {
  const { s, r, defects } = ctx;
  const hasScope = defects.some((d) => d.worksRequired.trim() || d.indicativeCostCents !== undefined || d.includedInDefectId);
  const sections: Page[] = [
    { key: "instruction", title: "Inspection Instructions & Scope", present: !!r.instruction, render: instruction },
    { key: "executive", title: "Executive Summary & Condition Rating", present: !!ctx.rating, render: executiveSummary },
    { key: "assessment", title: "Preliminary Assessment — Measured System Data", present: s.assessment.some((a) => a.attribute.trim() && (a.observed.trim() || a.status)), render: assessment },
    { key: "map", title: "Annotated Roof Map", present: !!ctx.mapSrc, render: roofMap },
    { key: "defects", title: "Defect Register — Findings & Recommendations", present: defects.length > 0, render: defectRegister },
    { key: "scope", title: "Prioritised Scope of Works", present: hasScope, render: scopeOfWorks },
    { key: "options", title: "Remediation Options & Lifecycle Comparison", present: s.options.some((o) => o.title.trim()), render: remediationOptions },
    { key: "investment", title: "Investment — Recommended Scope", present: s.lineItems.some((l) => l.title.trim()) || s.upgrades.some((u) => u.title.trim()), render: investment },
    { key: "warranty", title: "Warranty & Credentials", present: !!(s.warranty.manufacturer.years || s.warranty.workmanship.years || s.warranty.leakResponse.years || s.warranty.covers.trim()), render: warrantyAndCredentials },
    { key: "conclusion", title: "Conclusion & Next Steps", present: !!(s.narrative.conclusionLead.trim() || s.narrative.conclusionBody.trim() || s.narrative.recommendationCallout.trim()), render: conclusion },
  ];
  const appendices: Page[] = [
    { key: "codes", title: "Codes & Standards Cited", present: ctx.cited.length > 0, render: codesAppendix },
    { key: "rating", title: "Rating & Priority Methodology", present: !!ctx.rating, render: ratingAppendix },
    { key: "photos", title: "Photographic Index", present: ctx.photos.length > 0, render: photoIndex },
    { key: "terms", title: "Terms, Conditions & Acceptance", present: Object.values(s.terms).some((t) => t.trim()), render: termsAppendix },
  ];
  return { sections: sections.filter((p) => p.present), appendices: appendices.filter((p) => p.present) };
}

// The page frame (header band, card, footer). The Paged.js hook clones it onto every page.
function frameTemplate(r: ReportData, c: CompanyData, clientName: string): string {
  return `<div class="frame">
    <div class="frame-band">
      <div class="frame-row1"><img class="frame-logo" src="${SCOPEIFY_LOGO_WHITE}" alt=""><span class="frame-divider"></span>
        <span class="frame-section"></span><span class="frame-number">${esc(r.reportNumber)}</span></div>
      <div class="frame-row2"><span class="company">${esc(c.name)}</span><span class="client">${esc(clientName)}</span></div>
    </div>
    <div class="frame-stripe"></div>
    <div class="frame-card"></div>
    <div class="frame-foot"><span class="company">${esc(c.name)}</span>
      <span>Inspection report ${esc(r.reportNumber)} · ${esc(clientName)}</span><span class="page"></span></div>
  </div>`;
}

// Runs after Paged.js has laid out the pages: stamps the frame on each page with that page's section name and
// number, fills in the page count, then flags the document as ready to print. Photo plate pages are numbered
// separately ("PHOTO INSERT n / m"), as in the reference; the cover and back page carry the Scopeify mark.
const frameScript = (frameHtml: string) => `
var FRAME_HTML = ${JSON.stringify(frameHtml).replace(/</g, "\\u003c")};
window.PagedConfig = { auto: true, after: function () {
  var pages = Array.prototype.slice.call(document.querySelectorAll('.pagedjs_page'));
  var isPlate = function (page) { return !!page.querySelector('[data-plates]'); };
  var total = pages.filter(function (p) { return !isPlate(p); }).length;
  var plates = pages.length - total, n = 0, k = 0, current = '';
  var pad = function (x) { return x < 10 ? '0' + x : String(x); };
  pages.forEach(function (page) {
    var starts = page.querySelectorAll('[data-header]:not([data-split-from])');
    var continuing = !!page.querySelector('[data-split-from]');
    var name = starts.length && !continuing ? starts[0].getAttribute('data-header') : current;
    if (starts.length) { var last = starts[starts.length - 1]; current = last.getAttribute('data-header-cont') || last.getAttribute('data-header'); }
    if (!name && starts.length) name = starts[0].getAttribute('data-header');
    var holder = document.createElement('div'); holder.innerHTML = FRAME_HTML; var frame = holder.firstElementChild;
    if (page.querySelector('[data-brand]')) frame.classList.add('with-brand');
    frame.querySelector('.frame-section').textContent = name;
    if (isPlate(page)) { frame.classList.add('plates-frame'); frame.querySelector('.page').textContent = 'Photo insert ' + (++k) + ' / ' + plates; }
    else frame.querySelector('.page').textContent = pad(++n) + ' / ' + pad(total);
    page.querySelector('.pagedjs_pagebox').prepend(frame);
  });
  document.querySelectorAll('[data-total-pages]').forEach(function (el) { el.textContent = total; });
  window.__reportReady = true;
} };`;

export function renderReportHtml(input: RenderInput, options: RenderOptions): string {
  const base = buildCtx(input, options.allowedImageOrigins);
  const { sections, appendices } = plan(base);
  const contents = buildContents(sections, appendices).map((e) =>
    appendices.some((a) => a.key === e.key) && e.key !== "terms" ? { ...e, title: `Appendix ${e.number} — ${e.title}` } : e,
  );
  const numberOf = new Map(contents.map((e) => [e.key, e.number]));
  const ctx: Ctx = { ...base, contents, sectionNo: (key) => numberOf.get(key) ?? null };
  const entry = (p: Page) => ({ ...contents.find((e) => e.key === p.key)!, title: p.title });

  const body = [
    cover(ctx),
    contentsPage(ctx),
    ...sections.map((p) => p.render(ctx, entry(p))),
    ...appendices.flatMap((p) => [p.render(ctx, entry(p)), p.key === "photos" ? photoPlates(ctx) : ""]),
    backPage(ctx),
  ].join("\n");

  const { r, c, clientName } = ctx;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${esc(`Inspection report ${r.reportNumber} · ${clientName}`)}</title>
<style>${options.fontCss}${REPORT_CSS}</style>
${options.pagedScript ? `<script>${frameScript(frameTemplate(r, c, clientName))}</script><script>${options.pagedScript.replace(/<\/script/gi, "<\\/script")}</script>` : ""}
</head><body>
${body}
</body></html>`;
}
