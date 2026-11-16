import { CATEGORIES, countBy, formatCents, formatRating, PRIORITIES, PRIORITY_INFO, RATING_BANDS, type ContentsEntry } from "../derive";
import { esc, paragraphs } from "../escape";
import { callout, formatDate, join, label, sectionOpen, type Ctx } from "../context";

export const BAND_COLORS: Record<string, string> = {
  Excellent: "var(--pass)",
  Good: "var(--p3)",
  Fair: "var(--p2)",
  Marginal: "var(--p2)",
  Poor: "var(--p1)",
};

const CATEGORY_COLORS: Record<string, string> = {
  "Water ingress": "var(--p1)",
  "Non-compliant": "var(--p2)",
  Maintenance: "var(--p3)",
  "Height safety": "var(--p4)",
};

export function cover({ r, c, rating, clientName, address, logo, cover, defects }: Ctx): string {
  const area = r.roof?.areaSqft ? r.roof.areaSqft.toLocaleString("en-US") : "";
  const system = r.roof?.system ?? "";
  const ratingText = rating ? `${formatRating(rating.rating)} / 10` : "";
  const stats = join(
    [area && `${area} sq ft ${system}`, defects.length > 0 && `${defects.length} defects recorded`, ratingText && `Condition ${ratingText}`],
    " · ",
  );
  const contact = join([c.phone, c.email], " · ");
  const tagline = c.defaults.coverTagline.trim();
  const kpi = (big: string, small: string) => `<div class="kpi"><div class="big">${esc(big)}</div><div class="small">${esc(small)}</div></div>`;
  return `<section class="cover" data-header="Commercial Roof Condition Report" data-brand>
    ${cover ? `<div class="cover-hero"><img src="${esc(cover.src)}" alt="">${tagline ? `<div class="cover-strip">${esc(tagline)}</div>` : ""}</div>` : tagline ? `<div class="cover-strip">${esc(tagline)}</div>` : ""}
    <p class="cover-eyebrow">Commercial roof condition inspection report</p>
    <h1 class="cover-client">${esc(clientName)}</h1>
    <p class="cover-address">${esc(address)}</p>
    <p class="cover-stats">${esc(stats)}</p>
    <div class="kpis">
      ${kpi(area, join(["sq ft", system], " · "))}
      ${defects.length ? kpi(String(defects.length), "Defects recorded") : ""}
      ${kpi(ratingText, "Condition rating")}
    </div>
    <div class="meta">
      <div><div class="k">Report #</div><div class="v">${esc(r.reportNumber)}</div></div>
      <div><div class="k">Date issued</div><div class="v">${esc(formatDate(r.dateIssued))}</div></div>
      <div><div class="k">Prepared by</div><div class="v">${esc(r.inspector?.name ?? c.inspector.name)}</div></div>
      <div><div class="k">Valid for</div><div class="v">${esc(r.validDays ?? 30)} days</div></div>
    </div>
    <div class="cover-company">
      <div>
        ${logo ? `<img class="logo" src="${esc(logo)}" alt="">` : ""}
        <div class="name">${esc(c.name)}</div>
        ${contact ? `<div class="contact">${esc(contact)}</div>` : ""}
        ${c.license.number ? `<div class="license">Lic. ${esc(c.license.number)}</div>` : ""}
      </div>
      <div class="generated">Generated with Scopeify</div>
    </div>
  </section>`;
}

function howToUse(ctx: Ctx): string {
  const { defects, sectionNo } = ctx;
  if (!defects.length) return "";
  const last = defects[defects.length - 1].ref;
  const uses = [
    sectionNo("map") && `on the roof map in Section ${sectionNo("map")}`,
    sectionNo("scope") && `in the scope of works table in Section ${sectionNo("scope")}`,
    sectionNo("investment") && `in the pricing in Section ${sectionNo("investment")}`,
    sectionNo("photos") && `in the photographic index in Appendix ${sectionNo("photos")}`,
  ].filter((u): u is string => !!u);
  const where = uses.length > 1 ? `${uses.slice(0, -1).join(", ")}, and ${uses[uses.length - 1]}` : uses[0];
  const text =
    `Every defect in Section ${sectionNo("defects")} carries a unique reference (D-01${defects.length > 1 ? ` through ${last}` : ""}).` +
    (where ? ` That reference is used consistently ${where}.` : "") +
    " A contractor can be instructed against any individual line item, and completed work can be signed off against the same reference at re-inspection.";
  return callout("How to use this document", text);
}

export function contentsPage(ctx: Ctx): string {
  const { contents, defects, photos, cited } = ctx;
  const p1 = defects.filter((d) => d.priority === "P1").length;
  const kpi = (title: string, value: number, note: string) =>
    value ? `<div>${label(title)}<div class="big">${value}</div><div class="note">${esc(note)}</div></div>` : "";
  const kpis = [
    kpi("Defects recorded", defects.length, `Across ${new Set(defects.map((d) => d.category)).size} categories`),
    kpi("Immediate (P1)", p1, "Action within 30 days"),
    kpi("Photographs", photos.length, "Cross-referenced"),
    kpi("Standards cited", cited.length, ctx.sectionNo("codes") ? `See Appendix ${ctx.sectionNo("codes")}` : ""),
    `<div>${label("Report pages")}<div class="big" data-total-pages>—</div><div class="note">Incl. appendices</div></div>`,
  ].filter(Boolean);
  const rows = contents.map((e) => `<div class="toc-row"><span class="n">${esc(e.number)}</span><span>${esc(e.title)}</span></div>`);
  return `<section class="section" data-header="Contents">
    <p class="eyebrow">Contents</p><h1 class="title">What is in this report</h1>
    <div class="toc" style="grid-template-rows: repeat(${Math.ceil(rows.length / 2)}, auto)">${rows.join("")}</div>
    ${howToUse(ctx)}
    <div class="kpi-strip" style="grid-template-columns: repeat(${kpis.length}, 1fr)">${kpis.join("")}</div>
  </section>`;
}

function infoCell(title: string, value: string, note: string): string {
  if (!value.trim() && !note.trim()) return "";
  return `<div class="info-cell">${label(title)}<div class="value">${esc(value)}</div><div class="note">${esc(note)}</div></div>`;
}

export function instruction(ctx: Ctx, entry: ContentsEntry): string {
  const ins = ctx.r.instruction;
  if (!ins) return "";
  const by = ins.instructedBy;
  const cells = [
    infoCell("Instructed by", join([by.name, by.role], ", "), by.company),
    infoCell("Date of instruction", formatDate(ins.instructionDate), ins.instructionNote),
    infoCell("Date of inspection", formatDate(ins.inspectionDate), ins.inspectionNote),
    infoCell("Last measurable rainfall", ins.rainfall, ins.rainfallNote),
    infoCell("Areas surveyed", ins.areasSurveyed, ins.areasNote),
    infoCell("Occupancy at time", ins.occupancy, ins.occupancyNote),
  ].join("");
  const background = ins.background.trim() || ins.backgroundBullets.some((b) => b.trim());
  const insp = ctx.r.inspector;
  const certs = insp?.certifications.filter((x) => x.name.trim()) ?? [];
  const limitations = ins.limitations.filter((l) => l.title.trim() || l.text.trim());
  const keep = (items: string[]) => items.map((i) => i.trim()).filter(Boolean);

  const methodology = [
    ins.methodology.trim() && `<h2 class="sub">Methodology</h2>${paragraphs(ins.methodology)}`,
    limitations.length &&
      `<h2 class="sub">Limitations &amp; Exclusions</h2><p>This report is based on conditions observed on the date of inspection and is subject to the following limitations. Findings should be read in that context.</p><ul class="bullets">${limitations
        .map((l) => `<li class="limitation"><strong>${esc(l.title)}.</strong> ${esc(l.text)}</li>`)
        .join("")}</ul>`,
    callout("Disclosure of interest", ins.disclosure),
    insp?.name.trim() &&
      `<h2 class="sub">Inspector</h2><div class="info-grid" style="grid-template-columns: repeat(4, 1fr)">
        <div class="info-cell">${label("Inspector")}<div class="value">${esc(insp.name)}</div><div class="note">${esc(insp.title)}</div></div>
        ${infoCell("License", insp.license.number, insp.license.expiry && `Expires ${insp.license.expiry}`)}
        ${certs.length ? `<div class="info-cell">${label("Certifications")}${certs.map((x) => `<div class="value">${esc(join([x.name, x.number], " "))}</div>`).join("")}</div>` : ""}
        ${infoCell("Insurance", insp.insurance.summary, insp.insurance.note)}
      </div>`,
  ].filter(Boolean);

  return `<section class="section" data-header="Inspection &amp; Scope" data-header-cont="Methodology">
    ${sectionOpen(entry)}
    ${ctx.s.narrative.instructionLead.trim() ? `<div class="lead">${paragraphs(ctx.s.narrative.instructionLead)}</div>` : ""}
    ${cells ? `<div class="info-grid">${cells}</div>` : ""}
    ${background ? `<h2 class="sub">Reason for Inspection &amp; Background</h2>${paragraphs(ins.background)}${keep(ins.backgroundBullets).length ? `<ul class="bullets">${keep(ins.backgroundBullets).map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}` : ""}
    ${keep(ins.agreedScope).length ? `<h2 class="sub">Agreed Scope of Inspection</h2><ul class="bullets two-col">${keep(ins.agreedScope).map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}
  </section>
  ${methodology.length ? `<section class="section" data-header="Methodology">${methodology.join("")}</section>` : ""}`;
}

function defectsBreakdown({ defects }: Ctx): string {
  if (!defects.length) return "<div></div>";
  const byPriority = countBy(defects.map((d) => d.priority), PRIORITIES);
  const byCategory = countBy(defects.map((d) => d.category), CATEGORIES);
  const max = Math.max(...Object.values(byCategory));
  const priorityRows = PRIORITIES.map((p) => {
    const info = PRIORITY_INFO[p];
    const text = p === "P1" ? "Immediate — within 30 days" : p === "P4" ? "Monitor at next inspection" : info.label;
    return `<tr><td style="width:34pt"><span class="badge badge-sm" style="color:${info.color}">${p}</span></td><td>${esc(text)}</td><td class="num"><strong>${byPriority[p]}</strong></td></tr>`;
  }).join("");
  const categoryRows = CATEGORIES.map(
    (cat) => `<tr><td>${esc(cat)}</td><td class="num" style="width:20pt"><strong>${byCategory[cat]}</strong></td>
      <td style="width:46%"><span class="bar" style="width:${max ? (byCategory[cat] / max) * 100 : 0}%;background:${CATEGORY_COLORS[cat]}"></span></td></tr>`,
  ).join("");
  return `<div>
    ${label("Defects by priority")}
    <table class="breakdown">${priorityRows}<tr class="total"><td colspan="2">Total recorded</td><td class="num">${defects.length}</td></tr></table>
    ${label("Defects by category")}
    <table class="breakdown">${categoryRows}</table>
  </div>`;
}

function financialSummary(ctx: Ctx): string {
  const options = ctx.s.options.filter((o) => o.title.trim());
  if (!options.length) return "";
  const rows = options
    .map((o, i) => {
      const letter = String.fromCharCode(65 + i);
      return `<tr class="${o.recommended ? "recommended" : ""}">
        <td><strong>${esc(letter)} — ${esc(o.title)}</strong>${o.recommended ? ` <span class="badge badge-rec">Recommended</span>` : ""}<div class="muted-sm">${esc(o.summary)}</div></td>
        <td>${o.recommended ? "<strong>" : ""}${o.indicativeCostCents !== undefined ? esc(formatCents(o.indicativeCostCents)) : ""}${o.recommended ? "</strong>" : ""}</td>
        <td>${esc(o.serviceLife)}</td><td>${esc(o.warrantyPosition)}</td></tr>`;
    })
    .join("");
  const pointers = [
    ctx.sectionNo("investment") && `Detailed pricing for the recommended option is set out in Section ${ctx.sectionNo("investment")}.`,
    ctx.sectionNo("options") && `A lifecycle comparison of the options is in Section ${ctx.sectionNo("options")}.`,
  ].filter(Boolean);
  return `<div class="keep"><h2 class="sub">Financial Summary</h2>
    <table class="fin"><thead><tr><th style="width:44%">Option</th><th>Indicative cost</th><th>Expected service life</th><th>Warranty position</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="footnote">Costs are indicative budget figures at the date of issue. ${esc(pointers.join(" "))}</p></div>`;
}

export function executiveSummary(ctx: Ctx, entry: ContentsEntry): string {
  const { r, c, rating, clientName, address } = ctx;
  if (!rating) return "";
  const color = BAND_COLORS[rating.band.label];
  const scale = RATING_BANDS.map((b, i) => {
    const top = i === 0 ? "10" : `${RATING_BANDS[i - 1].min - 0.1}`;
    return `<tr class="${b === rating.band ? "current" : ""}"><td style="width:42pt">${b.min}–${top}</td><td>${esc(b.label)} — ${esc(b.meaning.toLowerCase())}</td></tr>`;
  }).join("");
  const client = r.client;
  const n = ctx.s.narrative;
  return `<section class="section" data-header="Executive Summary" data-header-cont="Findings Summary">
    ${sectionOpen(entry, { title: "Executive Summary" })}
    ${n.executiveLead.trim() ? `<div class="lead">${paragraphs(n.executiveLead)}</div>` : ""}
    <div class="exec-grid">
      <div>
        ${label("Overall condition rating")}
        <div class="rating-box">
          <div><span class="num" style="color:${color}">${esc(formatRating(rating.rating))}</span><span class="of"> / 10</span></div>
          <div><div class="band" style="color:${color}">${esc(rating.band.label)}</div><div class="meaning">${esc(rating.band.meaning)}.</div></div>
        </div>
        ${label("Rating scale")}
        <table class="scale">${scale}</table>
      </div>
      ${defectsBreakdown(ctx)}
    </div>
    ${n.summaryOfFindings.trim() ? `<h2 class="sub">Summary of Findings</h2>${paragraphs(n.summaryOfFindings)}` : ""}
    ${financialSummary(ctx)}
    <div class="exec-grid parties">
      <div class="party">
        ${label("Prepared for")}
        <div class="name">${esc(clientName)}</div>
        <div>${esc(join([client?.contactName, client?.role], ", "))}</div>
        <div>${esc(address)}</div>
        <div>${esc(join([client?.phone, client?.email], " · "))}</div>
      </div>
      <div class="party">
        ${label("Prepared by")}
        <div class="name">${esc(c.name)}</div>
        <div>${esc(join([r.inspector?.name, r.inspector?.title], ", "))}</div>
        <div>${esc(join([c.address.street, c.address.city, join([c.address.state, c.address.zip], " ")], ", "))}</div>
        <div>${esc(join([c.inspector.phone || c.phone, c.inspector.email || c.email], " · "))}</div>
      </div>
    </div>
  </section>`;
}
