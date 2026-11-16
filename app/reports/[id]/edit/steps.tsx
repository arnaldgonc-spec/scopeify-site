"use client";

import type { Infer } from "convex/values";
import type { reportClient, reportInspector, reportInstruction, reportProperty, reportRoof, ratingFactor } from "@/convex/schema";
import { Field, ListEditor, TextArea } from "@/components/form";
import type { SaveState } from "./useAutosave";
import { computeRating, factorWeighted, formatRating, weightsTotal } from "@/lib/report/derive";
import type { ReportSections } from "@/lib/report/prefill";

export interface Draft extends ReportSections {
  dateIssued: string;
  validDays: number;
  client: Infer<typeof reportClient>;
  property: Infer<typeof reportProperty>;
  instruction: Infer<typeof reportInstruction>;
  inspector: Infer<typeof reportInspector>;
  roof: Infer<typeof reportRoof>;
  rating: { factors: Infer<typeof ratingFactor>[] };
}

export interface StepProps {
  draft: Draft;
  change: <K extends keyof Draft>(key: K, value: Draft[K]) => void;
  reportId: string;
  saveState: SaveState;
}

// Edits one narrative text (lead paragraphs, summaries, callouts).
export function NarrativeField({ draft, change, field, label, rows = 4, hint }: StepProps & { field: keyof Draft["narrative"]; label: string; rows?: number; hint?: string }) {
  return (
    <TextArea
      label={label}
      rows={rows}
      hint={hint}
      value={draft.narrative[field]}
      onChange={(v) => change("narrative", { ...draft.narrative, [field]: v })}
    />
  );
}

// "" → undefined, otherwise a finite number (or undefined if it isn't one).
export function toNumber(value: string): number | undefined {
  if (value.trim() === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

export function StringList({ label, items, onChange, addLabel }: { label: string; items: string[]; onChange: (items: string[]) => void; addLabel: string }) {
  return (
    <ListEditor
      label={label}
      items={items}
      onChange={onChange}
      newItem={() => ""}
      addLabel={addLabel}
      renderItem={(item, update, i) => <TextArea label={`Item ${i + 1}`} rows={2} value={item} onChange={update} />}
    />
  );
}

export function ClientStep({ draft, change }: StepProps) {
  const { client, property } = draft;
  const setClient = (patch: Partial<Draft["client"]>) => change("client", { ...client, ...patch });
  const setProperty = (patch: Partial<Draft["property"]>) => change("property", { ...property, ...patch });
  return (
    <>
      <div className="form-grid">
        <Field label="Client company" required value={client.company} onChange={(v) => setClient({ company: v })} autoComplete="organization" />
        <Field label="Contact name" value={client.contactName} onChange={(v) => setClient({ contactName: v })} />
        <Field label="Contact role" value={client.role} onChange={(v) => setClient({ role: v })} placeholder="Property Manager" />
        <Field label="Contact phone" type="tel" value={client.phone} onChange={(v) => setClient({ phone: v })} />
        <Field label="Contact email" type="email" value={client.email} onChange={(v) => setClient({ email: v })} />
      </div>
      <h3>Property</h3>
      <div className="form-grid">
        <Field label="Street address" required value={property.address} onChange={(v) => setProperty({ address: v })} autoComplete="street-address" />
        <Field label="City" value={property.city} onChange={(v) => setProperty({ city: v })} />
        <Field label="State" value={property.state} onChange={(v) => setProperty({ state: v })} />
        <Field label="ZIP" value={property.zip} onChange={(v) => setProperty({ zip: v })} autoComplete="postal-code" />
      </div>
      <h3>Report</h3>
      <div className="form-grid">
        <Field label="Date issued" type="date" value={draft.dateIssued} onChange={(v) => change("dateIssued", v)} />
        <Field
          label="Valid for (days)"
          type="number"
          value={String(draft.validDays)}
          onChange={(v) => change("validDays", Math.round(toNumber(v) ?? 30))}
        />
      </div>
    </>
  );
}

export function InstructionStep(props: StepProps) {
  const { draft, change } = props;
  const ins = draft.instruction;
  const set = (patch: Partial<Draft["instruction"]>) => change("instruction", { ...ins, ...patch });
  const insp = draft.inspector;
  const setInsp = (patch: Partial<Draft["inspector"]>) => change("inspector", { ...insp, ...patch });
  return (
    <>
      <NarrativeField {...props} field="instructionLead" label="Opening paragraph" rows={3} hint="Shown in bold at the top of Section 01, e.g. who commissioned the inspection and why." />
      <h3>Instructed by</h3>
      <div className="form-grid">
        <Field label="Name" value={ins.instructedBy.name} onChange={(v) => set({ instructedBy: { ...ins.instructedBy, name: v } })} />
        <Field label="Role" value={ins.instructedBy.role} onChange={(v) => set({ instructedBy: { ...ins.instructedBy, role: v } })} />
        <Field label="Company" value={ins.instructedBy.company} onChange={(v) => set({ instructedBy: { ...ins.instructedBy, company: v } })} />
      </div>
      <h3>Dates & conditions</h3>
      <div className="form-grid">
        <Field label="Date of instruction" type="date" value={ins.instructionDate} onChange={(v) => set({ instructionDate: v })} />
        <Field label="Instruction note" value={ins.instructionNote} onChange={(v) => set({ instructionNote: v })} placeholder="Verbal, confirmed by email July 22" />
        <Field label="Date of inspection" type="date" required value={ins.inspectionDate} onChange={(v) => set({ inspectionDate: v })} />
        <Field label="Time & weather" value={ins.inspectionNote} onChange={(v) => set({ inspectionNote: v })} placeholder="08:10–13:40 · 78°F, partly cloudy, dry" />
        <Field label="Last measurable rainfall" value={ins.rainfall} onChange={(v) => set({ rainfall: v })} placeholder="July 26, 2026 — 0.41 in" />
        <Field label="Rainfall note" value={ins.rainfallNote} onChange={(v) => set({ rainfallNote: v })} placeholder="48 hrs prior to inspection" />
        <Field label="Areas surveyed" value={ins.areasSurveyed} onChange={(v) => set({ areasSurveyed: v })} placeholder="42,800 SF — 100% of roof area" />
        <Field label="Areas note" value={ins.areasNote} onChange={(v) => set({ areasNote: v })} placeholder="No areas excluded from access" />
        <Field label="Occupancy at time" value={ins.occupancy} onChange={(v) => set({ occupancy: v })} placeholder="Warehouse tenanted, operating" />
        <Field label="Occupancy note" value={ins.occupancyNote} onChange={(v) => set({ occupancyNote: v })} />
      </div>
      <h3>Background & scope</h3>
      <TextArea label="Reason for inspection & background" rows={5} value={ins.background} onChange={(v) => set({ background: v })} />
      <StringList label="Background points" items={ins.backgroundBullets} onChange={(v) => set({ backgroundBullets: v })} addLabel="Add point" />
      <StringList label="Agreed scope of inspection" items={ins.agreedScope} onChange={(v) => set({ agreedScope: v })} addLabel="Add scope item" />
      <TextArea label="Methodology" rows={6} value={ins.methodology} onChange={(v) => set({ methodology: v })} />
      <ListEditor
        label="Limitations & exclusions"
        items={ins.limitations}
        onChange={(v) => set({ limitations: v })}
        newItem={() => ({ title: "", text: "" })}
        addLabel="Add limitation"
        renderItem={(item, update) => (
          <>
            <Field label="Title" value={item.title} onChange={(v) => update({ ...item, title: v })} />
            <TextArea label="Text" rows={2} value={item.text} onChange={(v) => update({ ...item, text: v })} />
          </>
        )}
      />
      <TextArea label="Disclosure of interest" rows={5} value={ins.disclosure} onChange={(v) => set({ disclosure: v })} />
      <h3>Inspector</h3>
      <div className="form-grid">
        <Field label="Name" value={insp.name} onChange={(v) => setInsp({ name: v })} />
        <Field label="Title" value={insp.title} onChange={(v) => setInsp({ title: v })} />
        <Field label="License number" value={insp.license.number} onChange={(v) => setInsp({ license: { ...insp.license, number: v } })} />
        <Field label="License expiry" value={insp.license.expiry} onChange={(v) => setInsp({ license: { ...insp.license, expiry: v } })} />
        <Field label="Insurance" value={insp.insurance.summary} onChange={(v) => setInsp({ insurance: { ...insp.insurance, summary: v } })} />
        <Field label="Insurance note" value={insp.insurance.note} onChange={(v) => setInsp({ insurance: { ...insp.insurance, note: v } })} />
      </div>
      <ListEditor
        label="Certifications"
        items={insp.certifications}
        onChange={(v) => setInsp({ certifications: v })}
        newItem={() => ({ name: "", number: "" })}
        addLabel="Add certification"
        renderItem={(item, update) => (
          <div className="form-grid">
            <Field label="Certification" value={item.name} onChange={(v) => update({ ...item, name: v })} />
            <Field label="Number" value={item.number} onChange={(v) => update({ ...item, number: v })} />
          </div>
        )}
      />
    </>
  );
}

export function RoofStep(props: StepProps) {
  const { draft, change } = props;
  const { roof, rating } = draft;
  const factors = rating.factors;
  const setFactor = (i: number, patch: Partial<Draft["rating"]["factors"][number]>) =>
    change("rating", { factors: factors.map((f, j) => (j === i ? { ...f, ...patch } : f)) });
  const total = weightsTotal(factors);
  const result = computeRating(factors);

  return (
    <>
      <div className="form-grid">
        <Field label="Roof system" required value={roof.system} onChange={(v) => change("roof", { ...roof, system: v })} placeholder="Ballasted EPDM" />
        <Field
          label="Roof area (SF)"
          required
          type="number"
          value={roof.areaSqft?.toString() ?? ""}
          onChange={(v) => change("roof", { ...roof, areaSqft: toNumber(v) })}
          placeholder="42800"
        />
      </div>

      <h3>Condition rating</h3>
      <p className="hint">Score each factor 0–10 and note the basis. The rating is the weighted total rounded to the nearest 0.5.</p>
      <div className="factor-list">
        {factors.map((f, i) => (
          <div className="factor-card" key={i}>
            <Field label="Factor" value={f.name} onChange={(v) => setFactor(i, { name: v })} />
            <div className="form-grid factor-numbers">
              <Field label="Weight (%)" type="number" step="1" value={String(f.weightPct)} onChange={(v) => setFactor(i, { weightPct: Math.round(toNumber(v) ?? 0) })} />
              <Field label="Score (0–10)" type="number" step="0.5" value={f.score?.toString() ?? ""} onChange={(v) => setFactor(i, { score: toNumber(v) })} />
            </div>
            <TextArea label="Basis" rows={2} value={f.basis} onChange={(v) => setFactor(i, { basis: v })} />
            <p className="hint">Weighted: {factorWeighted(f) ?? "—"}</p>
          </div>
        ))}
      </div>

      <div className="rating-summary" aria-live="polite">
        <p className={total === 100 ? "muted" : "error"}>Weights total {total}%{total !== 100 && " — they must total 100%."}</p>
        {result ? (
          <p>
            Weighted total <strong>{result.weighted}</strong> → condition rating{" "}
            <strong>
              {formatRating(result.rating)} / 10 · {result.band.label}
            </strong>
          </p>
        ) : (
          <p className="muted">Score every factor to see the rating.</p>
        )}
      </div>

      <h3>Executive summary</h3>
      <NarrativeField {...props} field="executiveLead" label="Lead paragraph" rows={4} hint="The bold opening of the executive summary: overall condition and what you recommend." />
      <NarrativeField {...props} field="summaryOfFindings" label="Summary of findings" rows={8} hint="Separate paragraphs with a blank line." />
    </>
  );
}
