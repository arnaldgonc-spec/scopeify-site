"use client";

import { useCallback, useState, type ReactNode } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { useAutosave, type SaveState } from "./useAutosave";
import { ClientStep, InstructionStep, RoofStep, type Draft, type StepProps } from "./steps";

// ponytail: steps 4–10 join this list as their milestones land.
const STEPS: { title: string; Component: (props: StepProps) => ReactNode }[] = [
  { title: "Client & property", Component: ClientStep },
  { title: "Instruction & scope", Component: InstructionStep },
  { title: "Roof & rating", Component: RoofStep },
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
  report_not_found: "This report no longer exists.",
};

function toDraft(r: Doc<"reports">): Draft {
  return {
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
  if (report === undefined) {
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
  return <Wizard report={report} />;
}

function Wizard({ report }: { report: Doc<"reports"> }) {
  const update = useMutation(api.reports.update);
  const [draft, setDraft] = useState<Draft>(() => toDraft(report));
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
        <Component draft={draft} change={change} />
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
