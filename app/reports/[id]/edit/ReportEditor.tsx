"use client";

import { useCallback, useState, type ReactNode } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import type { CompanyDefaults } from "@/convex/schema";
import { prefillSections } from "@/lib/report/prefill";
import { AssessmentStep, DefectsStep } from "./FindingsSteps";
import { MapStep, PhotosStep } from "./MediaSteps";
import { ClosingStep, OptionsStep } from "./CommercialSteps";
import { useAutosave, type SaveState } from "./useAutosave";
import { ClientStep, InstructionStep, RoofStep, type Draft, type StepProps } from "./steps";
import { ReviewStep } from "./ReviewStep";

const STEPS: { title: string; Component: (props: StepProps) => ReactNode }[] = [
  { title: "Client & property", Component: ClientStep },
  { title: "Instruction & scope", Component: InstructionStep },
  { title: "Roof & rating", Component: RoofStep },
  { title: "Assessment", Component: AssessmentStep },
  { title: "Defects", Component: DefectsStep },
  { title: "Photos", Component: PhotosStep },
  { title: "Roof map", Component: MapStep },
  { title: "Options & investment", Component: OptionsStep },
  { title: "Warranty, conclusion & terms", Component: ClosingStep },
  { title: "Review & generate", Component: ReviewStep },
];

const SAVE_LABELS: Record<SaveState, string> = {
  saved: "All changes saved",
  pending: "Unsaved changes…",
  saving: "Saving…",
  offline: "Offline — your changes will save when the connection returns",
  error: "Couldn't save",
};
const SAVE_ERRORS: Record<string, string> = {
  invalid_score: "Scores must be between 0 and 10.",
  invalid_weight: "Weights must be whole percentages between 0 and 100.",
  invalid_valid_days: "“Valid for” must be between 1 and 365 days.",
  invalid_area: "Roof area can't be negative.",
  invalid_amount: "Amounts must be zero or more.",
  invalid_percent: "Payment percentages must be whole numbers between 0 and 100.",
  invalid_marker: "A map marker is outside the image.",
  too_many_rows: "That list is too long (200 rows maximum).",
  report_not_found: "This report no longer exists.",
};

// Drafts created before a section existed get it prefilled from the company defaults.
function toDraft(r: Doc<"reports">, defaults: CompanyDefaults): Draft {
  const base = prefillSections(defaults);
  return {
    assessment: r.assessment ?? base.assessment,
    defects: r.defects ?? base.defects,
    customReferences: r.customReferences ?? base.customReferences,
    roofMap: r.roofMap ?? base.roofMap,
    options: r.options ?? base.options,
    lineItems: r.lineItems ?? base.lineItems,
    upgrades: r.upgrades ?? base.upgrades,
    paymentTerms: r.paymentTerms ?? base.paymentTerms,
    warranty: r.warranty ?? base.warranty,
    conclusion: r.conclusion ?? base.conclusion,
    terms: r.terms ?? base.terms,
    narrative: r.narrative ?? base.narrative,
    dateIssued: r.dateIssued ?? "",
    validDays: r.validDays ?? 30,
    client: r.client ?? { company: "", contactName: "", role: "", phone: "", email: "" },
    property: r.property ?? { address: "", city: "", state: "", zip: "" },
    instruction: r.instruction!,
    inspector: r.inspector!,
    roof: r.roof ?? { system: "", areaSqft: undefined },
    rating: r.rating ?? { factors: [] },
  };
}

export default function ReportEditor({ id }: { id: string }) {
  const report = useQuery(api.reports.get, { id });
  const company = useQuery(api.companies.mine);
  if (report === undefined || company === undefined) {
    return (
      <section className="card status-card">
        <div className="spinner" aria-hidden="true" />
        <p className="muted">Loading report…</p>
      </section>
    );
  }
  if (report === null) {
    return (
      <section className="card status-card">
        <h1>Report not found.</h1>
        <p className="muted">It may have been deleted, or it belongs to another account.</p>
        <Link className="btn" href="/dashboard">
          Back to dashboard
        </Link>
      </section>
    );
  }
  // Local state is the source of truth while editing; the server copy only seeds it once.
  if (!company) {
    return (
      <section className="card status-card">
        <h1>Finish your company profile first.</h1>
        <Link className="btn btn-blue" href="/settings?welcome=1">Go to settings</Link>
      </section>
    );
  }
  return <Wizard report={report} defaults={company.defaults} />;
}

function Wizard({ report, defaults }: { report: Doc<"reports">; defaults: CompanyDefaults }) {
  const update = useMutation(api.reports.update);
  const [draft, setDraft] = useState<Draft>(() => toDraft(report, defaults));
  const [step, setStep] = useState(0);
  const save = useCallback((patch: Partial<Draft>) => update({ id: report._id, patch }), [update, report._id]);
  const { queue, state, errorCode } = useAutosave<Partial<Draft>>(save);

  const change = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    queue({ [key]: value } as Partial<Draft>);
  };

  const { Component } = STEPS[step];
  const go = (to: number) => {
    setStep(to);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="wizard">
      <div className="wizard-head">
        <div>
          <div className="eyebrow">Report {report.reportNumber}</div>
          <h1>{draft.client.company || "New report"}</h1>
        </div>
        <p className={`save-state save-${state}`} role="status" aria-live="polite">
          {SAVE_LABELS[state]}
          {state === "error" && errorCode && <> — {SAVE_ERRORS[errorCode] ?? "please check your entries."}</>}
        </p>
      </div>

      <nav aria-label="Report steps">
        <ol className="step-bar">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <button type="button" aria-current={i === step ? "step" : undefined} onClick={() => go(i)}>
                <span className="step-num">{i + 1}</span> {s.title}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <section className="card form-section">
        <h2>
          {step + 1}. {STEPS[step].title}
        </h2>
        <Component draft={draft} change={change} reportId={report._id} saveState={state} />
      </section>

      <div className="save-bar">
        <button type="button" className="btn btn-ghost" disabled={step === 0} onClick={() => go(step - 1)}>
          Back
        </button>
        {step < STEPS.length - 1 ? (
          <button type="button" className="btn btn-blue" onClick={() => go(step + 1)}>
            Next: {STEPS[step + 1].title}
          </button>
        ) : (
          <Link className="btn" href="/dashboard">
            Done for now
          </Link>
        )}
      </div>
    </div>
  );
}
