import { formatCents, sumCents, type ContentsEntry } from "../derive";
import { esc, paragraphs } from "../escape";
import { bullets, callout, label, refList, sectionOpen, type Ctx } from "../context";

const OPTION_ROWS: [key: keyof Ctx["s"]["options"][number]["rows"], title: string][] = [
  ["scope", "Scope"],
  ["initialCost", "Initial cost"],
  ["tenYearTotal", "Total over 10 yrs"],
  ["expectedLife", "Expected life"],
  ["warranty", "Warranty"],
  ["findingsResolved", "Findings resolved"],
  ["codeCompliance", "Code compliance"],
  ["insurancePosition", "Insurance position"],
  ["tenantDisruption", "Tenant disruption"],
  ["risk", "Risk"],
];

export function remediationOptions(ctx: Ctx, entry: ContentsEntry): string {
  const options = ctx.s.options.filter((o) => o.title.trim());
  const n = ctx.s.narrative;
  const head = options.map((o, i) => `<th>${String.fromCharCode(65 + i)} — ${esc(o.title)}</th>`).join("");
  const rows = OPTION_ROWS.filter(([key]) => options.some((o) => o.rows[key].trim()))
    .map(([key, title]) => {
      const bold = key === "initialCost" || key === "tenYearTotal";
      const cells = options.map((o) => `<td>${bold && o.recommended ? `<strong>${esc(o.rows[key])}</strong>` : esc(o.rows[key])}</td>`).join("");
      return `<tr><th scope="row">${esc(title)}</th>${cells}</tr>`;
    })
    .join("");
  return `<section class="section" data-header="Remediation Options">
    ${sectionOpen(entry, { title: "Remediation Options" })}
    ${n.optionsLead.trim() ? `<div class="lead">${paragraphs(n.optionsLead)}</div>` : ""}
    ${rows ? `<table class="options"><thead><tr><th style="width:22%"></th>${head}</tr></thead><tbody>${rows}</tbody></table>` : ""}
    ${callout("Assessment", n.optionsAssessment)}
  </section>`;
}

const amount = (cents: number | undefined, plus = false) => (cents === undefined ? "" : `${plus ? "+" : ""}${formatCents(cents)}`);

export function investment(ctx: Ctx, entry: ContentsEntry): string {
  const items = ctx.s.lineItems.filter((l) => l.title.trim());
  const upgrades = ctx.s.upgrades.filter((u) => u.title.trim());
  const t = ctx.s.paymentTerms;
  const n = ctx.s.narrative;
  const total = sumCents(items.map((l) => l.amountCents));
  const terms = [
    ["Deposit", t.depositPct, t.depositNote],
    ["Progress", t.progressPct, t.progressNote],
    ["Final", t.finalPct, t.finalNote],
  ].filter(([, pct]) => pct) as [string, number, string][];
  const itemRows = items
    .map(
      (l) => `<tr><td><strong>${esc(l.title)}</strong><div class="muted-sm">${esc(l.description)}</div></td><td>${esc(l.quantity)}</td>
        <td>${esc(refList(l.resolvesDefectIds, ctx.refOf))}</td><td class="num">${esc(amount(l.amountCents))}</td></tr>`,
    )
    .join("");
  const upgradeRows = upgrades
    .map(
      (u) => `<tr><td><strong>${esc(u.title)}</strong><div class="muted-sm">${esc(u.description)}</div></td>
        <td>${esc(refList(u.resolvesDefectIds, ctx.refOf))}</td><td class="num">${esc(amount(u.amountCents, true))}</td></tr>`,
    )
    .join("");
  return `<section class="section" data-header="Investment" data-header-cont="Investment Continued">
    ${sectionOpen(entry)}
    ${n.investmentLead.trim() ? paragraphs(n.investmentLead) : ""}
    ${
      items.length
        ? `<table class="invest"><thead><tr><th>Item</th><th style="width:14%">Qty</th><th style="width:20%">Resolves</th><th class="num" style="width:14%">Amount</th></tr></thead><tbody>${itemRows}</tbody></table>
    <div class="total-investment"><div>${label("Total investment")}</div><div class="big-total">${esc(formatCents(total))}</div></div>`
        : ""
    }
    ${terms.length ? `<div class="terms-cards" style="grid-template-columns: repeat(${terms.length}, 1fr)">${terms.map(([title, pct, note]) => `<div>${label(title)}<div class="pct">${pct}%</div><div class="note">${esc(note)}</div></div>`).join("")}</div>` : ""}
    ${n.invoiceTerms.trim() ? `<p class="footnote">${esc(n.invoiceTerms)}</p>` : ""}
    ${
      upgrades.length
        ? `<h2 class="sub">Optional Upgrades &amp; Alternates</h2><p>The following can be added at signing.</p>
      <table class="invest"><thead><tr><th>Option</th><th style="width:20%">Resolves</th><th class="num" style="width:14%">Add to contract</th></tr></thead><tbody>${upgradeRows}</tbody></table>`
        : ""
    }
  </section>`;
}

export function warrantyAndCredentials(ctx: Ctx, entry: ContentsEntry): string {
  const w = ctx.s.warranty;
  const c = ctx.c;
  const card = (title: string, big: string, note: string) => (big.trim() ? `<div>${label(title)}<div class="big">${esc(big)}</div><div class="note">${esc(note)}</div></div>` : "");
  const yrs = (years: number | undefined) => (years ? `${years} yr` : "");
  const warranty = [
    card("Manufacturer NDL warranty", yrs(w.manufacturer.years), w.manufacturer.note),
    card("Workmanship warranty", yrs(w.workmanship.years), w.workmanship.note),
    card("Leak response", yrs(w.leakResponse.years), w.leakResponse.note),
  ].filter(Boolean);
  const [firstCert, ...otherCerts] = c.certifications.filter((x) => x.name.trim());
  const credentials = [
    card("Licensed", c.license.number, c.license.expiry && `Expires ${c.license.expiry}`),
    card("Insured", c.insurance.summary, c.insurance.note),
    firstCert ? card("Certification", firstCert.name, otherCerts.map((x) => `${x.name} ${x.number}`.trim()).join(" · ") || firstCert.number) : "",
    c.inBusinessSince ? card("In business", `Since ${c.inBusinessSince}`, c.address.city) : "",
  ].filter(Boolean);
  const grid = (cards: string[]) => (cards.length ? `<div class="cred-grid" style="grid-template-columns: repeat(${cards.length}, 1fr)">${cards.join("")}</div>` : "");
  return `<section class="section" data-header="Warranty &amp; Credentials">
    ${sectionOpen(entry)}
    ${grid(warranty)}
    ${grid(credentials)}
    ${w.covers.trim() ? `<h2 class="sub">What the Warranty Covers</h2>${paragraphs(w.covers)}` : ""}
    ${w.excludes.trim() ? `<h2 class="sub">What It Does Not Cover</h2>${paragraphs(w.excludes)}` : ""}
    ${w.completionDocs.some((d) => d.trim()) ? `<h2 class="sub">Documentation Provided at Completion</h2>${bullets(w.completionDocs, true)}` : ""}
  </section>`;
}

export function conclusion(ctx: Ctx, entry: ContentsEntry): string {
  const n = ctx.s.narrative;
  const k = ctx.s.conclusion;
  const steps = k.nextSteps.filter((x) => x.title.trim());
  return `<section class="section" data-header="Conclusion &amp; Next Steps">
    ${sectionOpen(entry)}
    ${n.conclusionLead.trim() ? `<div class="lead">${paragraphs(n.conclusionLead)}</div>` : ""}
    ${paragraphs(n.conclusionBody)}
    ${callout("Recommendation", n.recommendationCallout)}
    ${steps.length ? `<div class="steps" style="grid-template-columns: repeat(${steps.length}, 1fr)">${steps.map((x, i) => `<div>${label(`Step ${i + 1}`)}<div class="step-title">${esc(x.title)}</div><div class="note">${esc(x.text)}</div></div>`).join("")}</div>` : ""}
    ${k.reinspection.trim() ? `<h2 class="sub">Re-Inspection &amp; Ongoing Record</h2>${paragraphs(k.reinspection)}` : ""}
    ${k.pricingNote.trim() ? `<p class="footnote">${esc(k.pricingNote)}</p>` : ""}
  </section>`;
}
