import { CATEGORIES, CATEGORY_DEFINITIONS, factorWeighted, formatRating, PRIORITIES, PRIORITY_INFO, type ContentsEntry } from "../derive";
import { esc, paragraphs } from "../escape";
import { callout, formatDate, sectionOpen, type Ctx, type Photo } from "../context";
import { SCOPEIFY_LOGO_NAVY } from "../brand";
import { BAND_COLORS } from "./front";

export function codesAppendix(ctx: Ctx, entry: ContentsEntry): string {
  const rows = ctx.cited
    .map(
      ({ reference: x, appliedTo }) => `<tr><td><strong>${esc(x.code)}</strong><div class="muted-sm">${esc(x.title)}</div></td>
        <td>${esc(x.summary)}</td><td>${esc(appliedTo)}</td><td>${esc(x.publisher)}</td></tr>`,
    )
    .join("");
  return `<section class="section" data-header="Codes &amp; Standards">
    ${sectionOpen(entry, { appendix: true, title: "Codes & Standards Cited" })}
    <p>Every non-compliance recorded in this report is tied to a published requirement. The summaries below are our paraphrase of the relevant requirement, provided so the finding can be understood in context; they are not reproductions of the published text. The full clauses should be read in the source documents, which are available from the publishing bodies listed.</p>
    <table class="codes"><thead><tr><th style="width:22%">Reference</th><th>Requirement in summary</th><th style="width:17%">Applied to</th><th style="width:12%">Publisher</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="footnote">Local amendments apply. Where a local amendment is more stringent than the model code cited above, the local requirement governs. Manufacturer specifications may exceed code minimums, and where the system is installed under a manufacturer warranty the stricter of the two applies.</p>
  </section>`;
}

export function ratingAppendix({ r, rating }: Ctx, entry: ContentsEntry): string {
  if (!rating) return "";
  const factors = r.rating?.factors ?? [];
  const color = BAND_COLORS[rating.band.label];
  const rows = factors
    .map(
      (f) => `<tr><td>${esc(f.name)}</td><td class="num">${f.weightPct}%</td><td class="num">${esc(f.score)}</td>
        <td class="num">${esc(factorWeighted(f)?.toFixed(2))}</td><td>${esc(f.basis)}</td></tr>`,
    )
    .join("");
  const priorities = PRIORITIES.map((p) => {
    const info = PRIORITY_INFO[p];
    return `<tr><td><span class="badge" style="color:${info.color}">${p}</span></td><td>${esc(info.timeframe)}</td><td>${esc(info.definition)}</td></tr>`;
  }).join("");
  const categories = CATEGORIES.map((cat) => `<tr><td>${esc(cat)}</td><td>${esc(CATEGORY_DEFINITIONS[cat])}</td></tr>`).join("");
  return `<section class="section" data-header="Rating Methodology" data-header-cont="Category Definitions">
    ${sectionOpen(entry, { appendix: true, title: "Rating & Priority Methodology" })}
    <p>How the condition rating on the cover was derived, and what each priority and category label means. This is included so the rating can be reproduced, challenged, and compared against future inspections of the same building.</p>
    <h2 class="sub">Condition Rating — How ${esc(formatRating(rating.rating))} Was Reached</h2>
    <p>The rating is a weighted score out of 10 across ${factors.length} weighted factors. Each factor is scored 0 to 10 on observed condition, then weighted and summed. The weighted total is rounded to the nearest 0.5.</p>
    <table>
      <thead><tr><th style="width:24%">Factor</th><th class="num" style="width:9%">Weight</th><th class="num" style="width:9%">Score</th><th class="num" style="width:11%">Weighted</th><th>Basis</th></tr></thead>
      <tbody>${rows}
        <tr class="total"><td>Weighted total</td><td></td><td></td><td class="num">${rating.weighted.toFixed(2)}</td><td></td></tr>
        <tr class="total"><td colspan="3">Rounded to nearest 0.5</td><td class="num">${esc(formatRating(rating.rating))}</td><td style="color:${color}">${esc(rating.band.label.toUpperCase())}</td></tr>
      </tbody>
    </table>
    <h2 class="sub">Priority Definitions</h2>
    <table><thead><tr><th style="width:12%">Priority</th><th style="width:18%">Timeframe</th><th>Definition</th></tr></thead><tbody>${priorities}</tbody></table>
    <h2 class="sub">Category Definitions</h2>
    <table><thead><tr><th style="width:22%">Category</th><th>Definition</th></tr></thead><tbody>${categories}</tbody></table>
    ${callout("On repeatability", `The same factors, weights, and scoring bands are applied at every inspection we carry out, so a rating issued for this building in future will be directly comparable to the ${formatRating(rating.rating)} recorded here. Where a subsequent inspection is carried out by a different party using a different method, the two ratings are not comparable and should not be presented as a trend.`)}
  </section>`;
}

const finding = (ctx: Ctx, p: Photo) => (p.defectId && ctx.refOf.get(p.defectId)) || "Context";

export function photoIndex(ctx: Ctx, entry: ContentsEntry): string {
  const date = formatDate(ctx.r.instruction?.inspectionDate);
  const rows = ctx.photos
    .map((p) => `<tr><td><strong>${esc(p.no)}</strong></td><td>${esc(finding(ctx, p))}</td><td>${esc(p.location)}</td><td>${esc(p.subject)}</td></tr>`)
    .join("");
  return `<section class="section" data-header="Photographic Index">
    ${sectionOpen(entry, { appendix: true, title: "Photographic Index" })}
    <p>${ctx.photos.length} photograph${ctx.photos.length === 1 ? " was" : "s were"} recorded${date ? ` on ${esc(date)}` : ""}. Reference numbers below correspond to the tags shown on each image in Section ${esc(ctx.sectionNo("defects") ?? "")}.</p>
    <table><thead><tr><th style="width:9%">Photo</th><th style="width:12%">Finding</th><th style="width:26%">Location</th><th>Subject</th></tr></thead><tbody>${rows}</tbody></table>
  </section>`;
}

// 2 × 2 plates per page on their own frameless pages (footer reads "PHOTO INSERT n / m").
export function photoPlates(ctx: Ctx): string {
  const pages: Photo[][] = [];
  for (let i = 0; i < ctx.photos.length; i += 4) pages.push(ctx.photos.slice(i, i + 4));
  return pages
    .map(
      (group, i) => `<section class="plates" data-header="Appendix ${esc(ctx.sectionNo("photos") ?? "")} / Photographic Plates" data-plates>
    ${i === 0 ? `<h1 class="plates-title">Photographic Plates</h1><p class="plates-intro">Photo insert sheets, cross-referenced to the photographic index.</p>` : ""}
    <div class="plates-grid">${group
      .map(
        (p) => `<div class="plate"><div class="plate-head"><span>Photo ${esc(p.no)}</span><span class="plate-ref">${esc(finding(ctx, p))}</span></div>
        <div class="plate-body"><img src="${esc(p.src)}" alt=""><p class="plate-loc">${esc(p.location)}</p><p class="plate-subject">${esc(p.subject)}</p></div></div>`,
      )
      .join("")}</div>
  </section>`,
    )
    .join("");
}

export function termsAppendix(ctx: Ctx, entry: ContentsEntry): string {
  const t = ctx.s.terms;
  const blocks = [
    ["Use of This Report", t.useOfReport],
    ["Pricing & Works", t.pricingAndWorks],
    ["Not Included in This Proposal", t.notIncluded],
  ]
    .filter(([, text]) => text.trim())
    .map(([title, text]) => `<h2 class="sub">${esc(title)}</h2>${paragraphs(text)}`)
    .join("");
  return `<section class="section" data-header="Terms &amp; Acceptance">
    ${sectionOpen(entry, { appendix: true, title: "Terms, Conditions & Acceptance" })}
    ${blocks}
    ${callout("Acceptance", t.acceptance)}
    <div class="sign-row"><div>Client signature</div><div>Printed name &amp; title</div><div>Date</div></div>
    <div class="sign-row"><div>${esc(ctx.c.name)} — authorised signature</div><div>Printed name &amp; title</div><div>Date</div></div>
  </section>`;
}

export function backPage({ r, c, clientName, cover }: Ctx): string {
  const ref = `Inspection report ${r.reportNumber}`;
  return `<section class="back" data-header="Report End" data-brand>
    <div class="back-hero">
      ${cover ? `<img src="${esc(cover.src)}" alt="">` : ""}
      <div class="back-hero-text">
        <div class="back-generated">Generated with Scopeify</div>
        <div>
          <div class="back-company">${esc(c.name)}</div>
          <div class="back-ref">${esc(ref)}</div>
          <div class="back-client">${esc(clientName)}</div>
        </div>
      </div>
    </div>
    <div class="back-brand">
      <img class="back-logo" src="${SCOPEIFY_LOGO_NAVY}" alt="Scopeify">
      <div class="back-what">Commercial roof condition inspection report</div>
    </div>
    <div class="back-foot">
      <div class="back-foot-company">${esc(c.name)}</div>
      <div class="back-foot-ref">${esc(ref)}${clientName ? ` · ${esc(clientName)}` : ""}</div>
    </div>
  </section>`;
}
