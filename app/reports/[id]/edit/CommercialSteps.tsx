"use client";

import { Checkbox, Field, ListEditor, MoneyField, TextArea } from "@/components/form";
import { defectRefs, formatCents, paymentTermsTotal, sumCents } from "@/lib/report/derive";
import { newId } from "@/lib/report/prefill";
import { NarrativeField, StringList, toNumber, type Draft, type StepProps } from "./steps";

type Option = Draft["options"][number];
type LineItem = Draft["lineItems"][number];

const OPTION_ROWS: [keyof Option["rows"], string][] = [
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

const emptyRows = (): Option["rows"] => Object.fromEntries(OPTION_ROWS.map(([k]) => [k, ""])) as Option["rows"];

function DefectPicker({ draft, value, onChange }: { draft: Draft; value: string[]; onChange: (ids: string[]) => void }) {
  const refs = defectRefs(draft.defects);
  const defects = draft.defects.filter((d) => d.title.trim()).sort((a, b) => (refs.get(a.id) ?? "").localeCompare(refs.get(b.id) ?? ""));
  if (!defects.length) return null;
  return (
    <fieldset className="defect-picker">
      <legend>Resolves</legend>
      {defects.map((d) => (
        <Checkbox key={d.id} label={`${refs.get(d.id)} ${d.title}`} checked={value.includes(d.id)} onChange={(on) => onChange(on ? [...value, d.id] : value.filter((x) => x !== d.id))} />
      ))}
    </fieldset>
  );
}

function LineItems({ draft, items, onChange, label, addLabel, withQuantity }: {
  draft: Draft; items: LineItem[]; onChange: (items: LineItem[]) => void; label: string; addLabel: string; withQuantity: boolean;
}) {
  return (
    <ListEditor
      label={label}
      items={items}
      onChange={onChange}
      newItem={() => ({ id: newId(), title: "", description: "", quantity: "", resolvesDefectIds: [], amountCents: undefined })}
      addLabel={addLabel}
      renderItem={(item, update) => (
        <div className="stack">
          <div className="form-grid">
            <Field label="Title" value={item.title} onChange={(v) => update({ ...item, title: v })} />
            {withQuantity && <Field label="Quantity" value={item.quantity} onChange={(v) => update({ ...item, quantity: v })} placeholder="42,800 SF" />}
            <MoneyField label="Amount ($)" cents={item.amountCents} onChange={(c) => update({ ...item, amountCents: c })} />
          </div>
          <TextArea label="Description" rows={2} value={item.description} onChange={(v) => update({ ...item, description: v })} />
          <DefectPicker draft={draft} value={item.resolvesDefectIds} onChange={(ids) => update({ ...item, resolvesDefectIds: ids })} />
        </div>
      )}
    />
  );
}

export function OptionsStep(props: StepProps) {
  const { draft, change } = props;
  const t = draft.paymentTerms;
  const setTerms = (patch: Partial<typeof t>) => change("paymentTerms", { ...t, ...patch });
  const pct = paymentTermsTotal(t);
  const total = sumCents(draft.lineItems.map((l) => l.amountCents));
  const pctField = (label: string, key: "depositPct" | "progressPct" | "finalPct") => (
    <Field label={`${label} (%)`} type="number" step="1" value={t[key]?.toString() ?? ""} onChange={(v) => setTerms({ [key]: toNumber(v) === undefined ? undefined : Math.round(toNumber(v)!) })} />
  );
  return (
    <>
      <h3>Remediation options</h3>
      <NarrativeField {...props} field="optionsLead" label="Lead paragraph" rows={2} />
      <ListEditor
        label="Options (up to 3)"
        max={3}
        items={draft.options}
        onChange={(v) => change("options", v)}
        newItem={() => ({ id: newId(), title: "", summary: "", recommended: false, indicativeCostCents: undefined, serviceLife: "", warrantyPosition: "", rows: emptyRows() })}
        addLabel="Add option"
        renderItem={(o, update, i) => (
          <div className="stack">
            <div className="form-grid">
              <Field label={`Option ${String.fromCharCode(65 + i)} title`} value={o.title} onChange={(v) => update({ ...o, title: v })} placeholder="Full tear-off & replacement" />
              <Field label="One-line summary" value={o.summary} onChange={(v) => update({ ...o, summary: v })} />
              <MoneyField label="Indicative cost ($)" cents={o.indicativeCostCents} onChange={(c) => update({ ...o, indicativeCostCents: c })} />
              <Field label="Expected service life" value={o.serviceLife} onChange={(v) => update({ ...o, serviceLife: v })} />
              <Field label="Warranty position" value={o.warrantyPosition} onChange={(v) => update({ ...o, warrantyPosition: v })} />
            </div>
            <Checkbox
              label="Recommended"
              checked={o.recommended}
              onChange={(on) => change("options", draft.options.map((x, j) => ({ ...(j === i ? o : x), recommended: j === i ? on : on ? false : x.recommended })))}
            />
            <details>
              <summary>Comparison table</summary>
              {OPTION_ROWS.map(([key, label]) => (
                <TextArea key={key} label={label} rows={2} value={o.rows[key]} onChange={(v) => update({ ...o, rows: { ...o.rows, [key]: v } })} />
              ))}
            </details>
          </div>
        )}
      />
      <NarrativeField {...props} field="optionsAssessment" label="Assessment (callout)" rows={5} />

      <h3>Investment — recommended scope</h3>
      <NarrativeField {...props} field="investmentLead" label="Intro" rows={3} />
      <LineItems draft={draft} items={draft.lineItems} onChange={(v) => change("lineItems", v)} label="Line items" addLabel="Add line item" withQuantity />
      <p className="rating-summary">Total investment: <strong>{formatCents(total)}</strong></p>
      <h4>Payment terms</h4>
      <div className="form-grid">
        {pctField("Deposit", "depositPct")}
        <Field label="Deposit note" value={t.depositNote} onChange={(v) => setTerms({ depositNote: v })} />
        {pctField("Progress", "progressPct")}
        <Field label="Progress note" value={t.progressNote} onChange={(v) => setTerms({ progressNote: v })} />
        {pctField("Final", "finalPct")}
        <Field label="Final note" value={t.finalNote} onChange={(v) => setTerms({ finalNote: v })} />
      </div>
      <p className={pct === 100 || pct === 0 ? "muted" : "error"}>Payment terms total {pct}%{pct !== 100 && pct !== 0 && " — they must total 100%."}</p>
      <NarrativeField {...props} field="invoiceTerms" label="Invoice terms note" rows={3} />
      <h4>Optional upgrades &amp; alternates</h4>
      <LineItems draft={draft} items={draft.upgrades} onChange={(v) => change("upgrades", v)} label="Upgrades" addLabel="Add upgrade" withQuantity={false} />
    </>
  );
}

export function ClosingStep(props: StepProps) {
  const { draft, change } = props;
  const w = draft.warranty;
  const setW = (patch: Partial<typeof w>) => change("warranty", { ...w, ...patch });
  const k = draft.conclusion;
  const setK = (patch: Partial<typeof k>) => change("conclusion", { ...k, ...patch });
  const terms = draft.terms;
  const setT = (patch: Partial<typeof terms>) => change("terms", { ...terms, ...patch });
  const term = (key: "manufacturer" | "workmanship" | "leakResponse", label: string) => (
    <>
      <Field label={`${label} (years)`} type="number" step="1" value={w[key].years?.toString() ?? ""} onChange={(v) => setW({ [key]: { ...w[key], years: toNumber(v) } })} />
      <Field label={`${label} note`} value={w[key].note} onChange={(v) => setW({ [key]: { ...w[key], note: v } })} />
    </>
  );
  return (
    <>
      <h3>Warranty</h3>
      <div className="form-grid">
        {term("manufacturer", "Manufacturer warranty")}
        {term("workmanship", "Workmanship warranty")}
        {term("leakResponse", "Leak response")}
      </div>
      <TextArea label="What the warranty covers" rows={4} value={w.covers} onChange={(v) => setW({ covers: v })} />
      <TextArea label="What it does not cover" rows={5} value={w.excludes} onChange={(v) => setW({ excludes: v })} />
      <StringList label="Documentation provided at completion" items={w.completionDocs} onChange={(v) => setW({ completionDocs: v })} addLabel="Add document" />
      <p className="hint">Credentials (license, insurance, certifications, years in business) come from your company profile.</p>

      <h3>Conclusion &amp; next steps</h3>
      <NarrativeField {...props} field="conclusionLead" label="Lead paragraph" rows={3} />
      <NarrativeField {...props} field="conclusionBody" label="Body" rows={6} hint="Separate paragraphs with a blank line." />
      <NarrativeField {...props} field="recommendationCallout" label="Recommendation (callout)" rows={4} />
      <ListEditor
        label="Next steps (up to 4)"
        max={4}
        items={k.nextSteps}
        onChange={(v) => setK({ nextSteps: v })}
        newItem={() => ({ title: "", text: "" })}
        addLabel="Add step"
        renderItem={(s, update) => (
          <>
            <Field label="Title" value={s.title} onChange={(v) => update({ ...s, title: v })} />
            <TextArea label="Text" rows={2} value={s.text} onChange={(v) => update({ ...s, text: v })} />
          </>
        )}
      />
      <TextArea label="Re-inspection & ongoing record" rows={4} value={k.reinspection} onChange={(v) => setK({ reinspection: v })} />
      <TextArea label="Pricing note" rows={2} value={k.pricingNote} onChange={(v) => setK({ pricingNote: v })} />

      <h3>Terms &amp; acceptance</h3>
      <TextArea label="Use of this report" rows={4} value={terms.useOfReport} onChange={(v) => setT({ useOfReport: v })} />
      <TextArea label="Pricing & works" rows={4} value={terms.pricingAndWorks} onChange={(v) => setT({ pricingAndWorks: v })} />
      <TextArea label="Not included in this proposal" rows={3} value={terms.notIncluded} onChange={(v) => setT({ notIncluded: v })} />
      <TextArea label="Acceptance" rows={3} value={terms.acceptance} onChange={(v) => setT({ acceptance: v })} />
    </>
  );
}
