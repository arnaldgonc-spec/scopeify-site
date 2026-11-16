import { ASSESSMENT_GROUPS, formatCents, PRIORITY_INFO, type ContentsEntry } from "../derive";
import { scopeByPriority } from "../derive";
import { esc, paragraphs } from "../escape";
import { callout, formatDate, label, photoFrame, sectionOpen, type Ctx } from "../context";

const STATUS_COLORS: Record<string, string> = {
  PASS: "var(--pass)",
  FAIL: "var(--p1)",
  MARGINAL: "var(--p2)",
  RECORD: "var(--p4)",
  "N/A": "var(--p4)",
};

const PRIORITY_BANDS: Record<string, { title: string; bg: string }> = {
  P1: { title: "Priority 1 — Immediate, within 30 days", bg: "#faedeb" },
  P2: { title: "Priority 2 — Within 12 months", bg: "#fbf3e6" },
  P3: { title: "Priority 3 — Within 3 years", bg: "#ecf1f7" },
  P4: { title: "Priority 4 — Monitor at next inspection", bg: "#f1f3f6" },
};

export function assessment(ctx: Ctx, entry: ContentsEntry): string {
  const rows = ctx.s.assessment.filter((a) => a.attribute.trim() && (a.observed.trim() || a.status));
  if (!rows.length) return "";
  const groups = [...ASSESSMENT_GROUPS, ...new Set(rows.map((r) => r.group).filter((g) => !(ASSESSMENT_GROUPS as readonly string[]).includes(g)))];
  const body = groups
    .map((group) => {
      const inGroup = rows.filter((r) => r.group === group);
      if (!inGroup.length) return "";
      return `<tr class="group-row"><td colspan="5">${esc(group)}</td></tr>${inGroup
        .map((a) => {
          const refs = a.referenceIds.map((id) => ctx.standardOf.get(id)).filter(Boolean).map((x) => x!.short ?? x!.code);
          const status = a.status
            ? `<span class="badge" style="color:${STATUS_COLORS[a.status] ?? "var(--p4)"}">${esc(a.status)}${a.statusNote.trim() ? ` (${esc(a.statusNote)})` : ""}</span>`
            : "";
          return `<tr><td>${esc(a.attribute)}</td><td>${esc(a.observed)}</td><td>${esc(a.requirement)}</td><td>${esc(refs.join("; ") || "—")}</td><td>${status}</td></tr>`;
        })
        .join("")}`;
    })
    .join("");
  return `<section class="section" data-header="Preliminary Assessment" data-header-cont="Assessment Continued">
    ${sectionOpen(entry, { title: "Preliminary Assessment" })}
    <p class="lead">Measured physical characteristics of the roof system as recorded on the day of inspection, each checked against the applicable code, standard, or manufacturer requirement. This is the compliance baseline against which the defects in Section ${esc(ctx.sectionNo("defects") ?? "")} are raised.</p>
    <table class="assess">
      <thead><tr><th style="width:22%">Attribute</th><th style="width:22%">Observed / measured</th><th style="width:22%">Requirement</th><th style="width:17%">Reference</th><th>Status</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
    ${ctx.s.narrative.assessmentNote.trim() ? `<div data-header="Assessment Notes">${callout("Why the preliminary assessment matters", ctx.s.narrative.assessmentNote)}</div>` : ""}
  </section>`;
}

const MARKER_LEGEND: Record<string, string> = {
  drain: "Primary roof drain",
  core: "Core cut location",
  leak: "Interior water entry (reported)",
};

function marker(ctx: Ctx, m: Ctx["s"]["roofMap"]["markers"][number]): string {
  const pos = `left:${m.x}%;top:${m.y}%`;
  if (m.type === "defect") {
    const d = ctx.defects.find((x) => x.id === m.defectId);
    if (!d) return "";
    return `<span class="mk mk-defect" style="${pos};background:${PRIORITY_INFO[d.priority].color}">${esc(d.ref.slice(2))}</span>`;
  }
  const text = m.label.trim() ? `<span class="mk-label">${esc(m.label)}</span>` : "";
  if (m.type === "drain") return `<span class="mk mk-drain" style="${pos}">${text}</span>`;
  if (m.type === "core") return `<span class="mk mk-core" style="${pos}">${text}</span>`;
  if (m.type === "leak") return `<span class="mk mk-leak" style="${pos}">${text}</span>`;
  return `<span class="mk mk-text" style="${pos}">${esc(m.label)}</span>`;
}

export function roofMap(ctx: Ctx, entry: ContentsEntry): string {
  const map = ctx.s.roofMap;
  if (!ctx.mapSrc) return "";
  const used = new Set(map.markers.map((m) => m.type));
  const priorities = [...new Set(map.markers.filter((m) => m.type === "defect").map((m) => ctx.defects.find((d) => d.id === m.defectId)?.priority))]
    .filter((p): p is NonNullable<typeof p> => !!p)
    .sort();
  const legend = [
    ...priorities.map((p) => `<li><span class="lg lg-dot" style="background:${PRIORITY_INFO[p].color}"></span>${p} — ${esc(PRIORITY_INFO[p].label)}</li>`),
    ...Object.entries(MARKER_LEGEND)
      .filter(([type]) => used.has(type))
      .map(([type, text]) => `<li><span class="lg lg-${type}"></span>${esc(text)}</li>`),
  ].join("");
  return `<section class="section" data-header="Annotated Roof Map">
    ${sectionOpen(entry, { title: "Annotated Roof Map" })}
    <p>Every defect recorded in Section ${esc(ctx.sectionNo("defects") ?? "")} is plotted below and numbered to match. Marker colour indicates priority.</p>
    <div class="map-wrap">
      <div class="map-figure">
        <div class="map-canvas"><img src="${esc(ctx.mapSrc)}" alt="">${map.markers.map((m) => marker(ctx, m)).join("")}</div>
        ${map.caption.trim() ? `<p class="footnote">${esc(map.caption)}</p>` : ""}
      </div>
      <div class="map-legend">
        ${map.northArrow ? `<div class="north"><span class="north-arrow"></span>N</div>` : ""}
        ${legend ? `${label("Legend")}<ul>${legend}</ul>` : ""}
      </div>
    </div>
    ${callout("Reading the map", ctx.s.narrative.mapNote)}
  </section>`;
}

function defectCard(ctx: Ctx, d: Ctx["defects"][number]): string {
  const info = PRIORITY_INFO[d.priority];
  const photo = ctx.photosOf(d.id)[0];
  const field = (title: string, text: string) => (text.trim() ? `${label(title)}${paragraphs(text)}` : "");
  const refText = d.referenceNote.trim() || d.referenceIds.map((id) => ctx.standardOf.get(id)).filter(Boolean).map((x) => `${x!.code} — ${x!.title}`).join("; ");
  const quantities = d.quantities.filter((q) => q.item.trim());
  const qtyTable = quantities.length
    ? `<table class="qty"><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit</th></tr></thead><tbody>${quantities
        .map((q) => `<tr><td>${esc(q.item)}</td><td class="num">${esc(q.qty)}</td><td class="num">${esc(q.unit)}</td></tr>`)
        .join("")}</tbody></table>`
    : "";
  const side = photo || qtyTable;
  return `<article class="defect" style="border-left-color:${info.color}">
    <header class="defect-head">
      <span class="dref">${esc(d.ref)}</span><h3>${esc(d.title)}</h3>
      <span class="badge" style="color:${info.color}">${esc(info.badge)}</span><span class="badge badge-muted">${esc(d.category)}</span>
    </header>
    <div class="${side ? "defect-body" : ""}">
      <div>
        ${field("Location", d.location)}${field("Observation", d.observation)}${field("Assessed cause", d.cause)}${field("Recommendation", d.recommendation)}
        ${refText ? `<p class="refline"><strong>Reference:</strong> ${esc(refText)}</p>` : ""}
      </div>
      ${side ? `<div>${photo ? `${photoFrame(photo, "defect-photo")}<p class="caption">${esc(photo.subject)}</p>` : ""}${qtyTable}</div>` : ""}
    </div>
  </article>`;
}

export function defectRegister(ctx: Ctx, entry: ContentsEntry): string {
  if (!ctx.defects.length) return "";
  const context = ctx.contextPhotos;
  const inspected = formatDate(ctx.r.instruction?.inspectionDate);
  return `<section class="section" data-header="Defect Register">
    ${sectionOpen(entry, { title: "Defect Register" })}
    <p>Each finding below is recorded with its location, what was observed, the assessed cause, the recommended rectification, the applicable standard, and measured quantities.${ctx.sectionNo("scope") ? ` Consolidated in priority order in Section ${esc(ctx.sectionNo("scope"))}.` : ""}</p>
    ${ctx.defects.map((d) => defectCard(ctx, d)).join("")}
  </section>
  ${
    context.length
      ? `<section class="section" data-header="Site Context &amp; Access">
    ${sectionOpen(entry, { continued: true, title: "Site Context & Access" })}
    <p>General site photographs${inspected ? ` recorded on ${esc(inspected)}` : ""}. Defect-specific close-ups are shown with their findings above${ctx.sectionNo("photos") ? `; the full index is at Appendix ${esc(ctx.sectionNo("photos"))}` : ""}.</p>
    <div class="context-grid">${context
      .map((p) => `<div class="context-item">${photoFrame(p, "context-photo")}<p class="caption"><strong>${esc(p.location)}.</strong> ${esc(p.subject)}</p></div>`)
      .join("")}</div>
  </section>`
      : ""
  }`;
}

export function scopeOfWorks(ctx: Ctx, entry: ContentsEntry): string {
  const groups = scopeByPriority(ctx.defects, ctx.refOf);
  const rows = groups
    .map(({ priority, rows, subtotal }) => {
      const band = PRIORITY_BANDS[priority];
      const color = PRIORITY_INFO[priority].color;
      return `<tr class="band-row" style="background:${band.bg};color:${color}"><td colspan="7">${esc(band.title)}</td></tr>
        ${rows
          .map((d) => {
            const cost = d.includedInDefectId
              ? `Incl. ${esc(ctx.refOf.get(d.includedInDefectId) ?? "")}`
              : d.indicativeCostCents !== undefined
                ? esc(formatCents(d.indicativeCostCents))
                : "";
            return `<tr><td><strong>${esc(d.ref)}</strong></td><td><span class="badge badge-sm" style="color:${color}">${priority}</span></td><td>${esc(d.category)}</td>
              <td>${esc(d.trade)}</td><td>${esc(d.worksRequired || d.recommendation)}</td><td>${esc(d.quantitySummary)}</td><td class="num">${cost}</td></tr>`;
          })
          .join("")}
        <tr class="subtotal" style="border-bottom-color:${color}"><td colspan="5"></td><td class="num">${priority} subtotal</td><td class="num">${esc(formatCents(subtotal))}</td></tr>`;
    })
    .join("");
  return `<section class="section" data-header="Scope of Works">
    ${sectionOpen(entry)}
    <p>This is the table to hand to a contractor. Every finding from Section ${esc(ctx.sectionNo("defects") ?? "")} appears here in priority order, with the trade required, the works to be carried out, measured quantities, and an indicative cost. It is structured to support staged delivery if budget requires it, and each line can be signed off individually at re-inspection.</p>
    <table class="scope">
      <thead><tr><th style="width:7%">Ref</th><th style="width:9%">Priority</th><th style="width:12%">Category</th><th style="width:11%">Trade</th><th>Works required</th><th style="width:13%">Quantity</th><th class="num" style="width:10%">Indicative</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p class="footnote">Indicative costs are for the individual line item priced as standalone work and are shown so that each finding can be evaluated on its own merits. Items marked “Incl.” are absorbed within another line and carry no separate cost.</p>
  </section>`;
}
