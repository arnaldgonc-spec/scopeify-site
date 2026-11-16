"use client";

import { useState } from "react";
import { Checkbox, Field, ListEditor, MoneyField, Select, TextArea } from "@/components/form";
import { ASSESSMENT_GROUPS, CATEGORIES, defectRefs, PRIORITIES, PRIORITY_INFO, STATUSES } from "@/lib/report/derive";
import { newId } from "@/lib/report/prefill";
import { STANDARDS } from "@/lib/standards";
import { NarrativeField, type Draft, type StepProps } from "./steps";

type Defect = Draft["defects"][number];

// Picks references from the standards library plus the report's own custom references.
function ReferencePicker({ draft, value, onChange }: { draft: Draft; value: string[]; onChange: (ids: string[]) => void }) {
  const all = [...STANDARDS.map((s) => ({ id: s.id, code: s.code, title: s.title })), ...draft.customReferences.filter((c) => c.code.trim())];
  const toggle = (id: string, on: boolean) => onChange(on ? [...value, id] : value.filter((x) => x !== id));
  const chosen = all.filter((s) => value.includes(s.id));
  return (
    <details className="ref-picker">
      <summary>References{chosen.length ? `: ${chosen.map((s) => s.code).join("; ")}` : " (none)"}</summary>
      <div className="ref-options">
        {all.map((s) => (
          <Checkbox key={s.id} label={`${s.code} — ${s.title}`} checked={value.includes(s.id)} onChange={(on) => toggle(s.id, on)} />
        ))}
      </div>
    </details>
  );
}

export function AssessmentStep(props: StepProps) {
  const { draft, change } = props;
  const rows = draft.assessment;
  return (
    <>
      <p className="hint">Record what you measured against each requirement. Rows with nothing observed and no status are left out of the PDF.</p>
      <ListEditor
        label="Assessment rows"
        items={rows}
        onChange={(v) => change("assessment", v)}
        newItem={() => ({ id: newId(), group: "Assembly", attribute: "", observed: "", requirement: "", referenceIds: [], status: "", statusNote: "" })}
        addLabel="Add row"
        renderItem={(row, update) => (
          <div className="stack">
            <div className="form-grid">
              <Select label="Group" value={row.group} onChange={(v) => update({ ...row, group: v })} options={ASSESSMENT_GROUPS} />
              <Field label="Attribute" value={row.attribute} onChange={(v) => update({ ...row, attribute: v })} />
              <Select label="Status" value={row.status} onChange={(v) => update({ ...row, status: v })} options={[{ value: "", label: "—" }, ...STATUSES]} />
              <Field label="Status note" value={row.statusNote} onChange={(v) => update({ ...row, statusNote: v })} placeholder="11 of 14" />
            </div>
            <div className="form-grid">
              <TextArea label="Observed / measured" rows={2} value={row.observed} onChange={(v) => update({ ...row, observed: v })} />
              <TextArea label="Requirement" rows={2} value={row.requirement} onChange={(v) => update({ ...row, requirement: v })} />
            </div>
            <ReferencePicker draft={draft} value={row.referenceIds} onChange={(ids) => update({ ...row, referenceIds: ids })} />
          </div>
        )}
      />
      <NarrativeField {...props} field="assessmentNote" label="Assessment note (optional callout)" rows={4} />
      <h3>Custom references</h3>
      <p className="hint">Codes or specifications that aren&rsquo;t in the built-in list, e.g. a manufacturer specification or a local amendment.</p>
      <ListEditor
        label="Custom references"
        items={draft.customReferences}
        onChange={(v) => change("customReferences", v)}
        newItem={() => ({ id: newId(), code: "", title: "", summary: "", publisher: "" })}
        addLabel="Add reference"
        renderItem={(ref, update) => (
          <div className="stack">
            <div className="form-grid">
              <Field label="Code" value={ref.code} onChange={(v) => update({ ...ref, code: v })} placeholder="Mfr. spec" />
              <Field label="Short title" value={ref.title} onChange={(v) => update({ ...ref, title: v })} />
              <Field label="Publisher" value={ref.publisher} onChange={(v) => update({ ...ref, publisher: v })} />
            </div>
            <TextArea label="Requirement in summary" rows={2} value={ref.summary} onChange={(v) => update({ ...ref, summary: v })} />
          </div>
        )}
      />
    </>
  );
}

function newDefect(order: number): Defect {
  return {
    id: newId(),
    title: "",
    priority: "P1",
    category: "Water ingress",
    location: "",
    observation: "",
    cause: "",
    recommendation: "",
    referenceIds: [],
    referenceNote: "",
    quantities: [],
    trade: "",
    worksRequired: "",
    quantitySummary: "",
    sortOrder: order,
  };
}

function DefectEditor({ draft, defect, update, refs }: { draft: Draft; defect: Defect; update: (d: Defect) => void; refs: Map<string, string> }) {
  const [open, setOpen] = useState(!defect.title);
  const set = (patch: Partial<Defect>) => update({ ...defect, ...patch });
  const others = draft.defects.filter((d) => d.id !== defect.id && d.title.trim());
  return (
    <div className="stack">
      <button type="button" className="defect-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <strong>{refs.get(defect.id) ?? "D-??"}</strong> {defect.title || "New defect"}
        <span className="badge-inline" style={{ color: PRIORITY_INFO[defect.priority].color }}>
          {defect.priority}
        </span>
      </button>
      {open && (
        <>
          <Field label="Title" required value={defect.title} onChange={(v) => set({ title: v })} />
          <div className="form-grid">
            <Select label="Priority" value={defect.priority} onChange={(v) => set({ priority: v as Defect["priority"] })} options={PRIORITIES.map((p) => ({ value: p, label: `${p} — ${PRIORITY_INFO[p].label}` }))} />
            <Select label="Category" value={defect.category} onChange={(v) => set({ category: v as Defect["category"] })} options={CATEGORIES} />
          </div>
          <TextArea label="Location" rows={2} value={defect.location} onChange={(v) => set({ location: v })} />
          <TextArea label="Observation" rows={4} value={defect.observation} onChange={(v) => set({ observation: v })} />
          <TextArea label="Assessed cause" rows={3} value={defect.cause} onChange={(v) => set({ cause: v })} />
          <TextArea label="Recommendation" rows={4} value={defect.recommendation} onChange={(v) => set({ recommendation: v })} />
          <ReferencePicker draft={draft} value={defect.referenceIds} onChange={(ids) => set({ referenceIds: ids })} />
          <TextArea label="Reference line (optional)" rows={2} hint="Leave empty to list the codes picked above." value={defect.referenceNote} onChange={(v) => set({ referenceNote: v })} />
          <ListEditor
            label="Quantities"
            items={defect.quantities}
            onChange={(v) => set({ quantities: v })}
            newItem={() => ({ item: "", qty: "", unit: "" })}
            addLabel="Add quantity"
            renderItem={(q, up) => (
              <div className="form-grid">
                <Field label="Item" value={q.item} onChange={(v) => up({ ...q, item: v })} />
                <Field label="Qty" value={q.qty} onChange={(v) => up({ ...q, qty: v })} />
                <Field label="Unit" value={q.unit} onChange={(v) => up({ ...q, unit: v })} placeholder="SF, LF, No., LS" />
              </div>
            )}
          />
          <h4>Scope of works line</h4>
          <div className="form-grid">
            <Field label="Trade" value={defect.trade} onChange={(v) => set({ trade: v })} placeholder="Roofing" />
            <Field label="Quantity summary" value={defect.quantitySummary} onChange={(v) => set({ quantitySummary: v })} placeholder="17,000 SF" />
            <Select
              label="Cost"
              value={defect.includedInDefectId ?? ""}
              onChange={(v) => set({ includedInDefectId: v || undefined, indicativeCostCents: v ? undefined : defect.indicativeCostCents })}
              options={[{ value: "", label: "Priced on its own" }, ...others.map((d) => ({ value: d.id, label: `Included in ${refs.get(d.id)} — ${d.title}` }))]}
            />
            {!defect.includedInDefectId && <MoneyField label="Indicative cost ($)" cents={defect.indicativeCostCents} onChange={(c) => set({ indicativeCostCents: c })} />}
          </div>
          <TextArea label="Works required (short)" rows={2} value={defect.worksRequired} onChange={(v) => set({ worksRequired: v })} />
        </>
      )}
    </div>
  );
}

export function DefectsStep({ draft, change }: StepProps) {
  const refs = defectRefs(draft.defects);
  return (
    <>
      <p className="hint">D numbers follow priority, then the order below. Link photos to defects on the Photos step.</p>
      <ListEditor
        label="Defects"
        items={draft.defects}
        onChange={(items) => change("defects", items.map((d, i) => ({ ...d, sortOrder: i + 1 })))}
        newItem={() => newDefect(draft.defects.length + 1)}
        addLabel="Add defect"
        renderItem={(d, update) => <DefectEditor draft={draft} defect={d} update={update} refs={refs} />}
      />
    </>
  );
}
