"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { missingRequired } from "@/lib/report/completeness";
import type { StepProps } from "./steps";

const GENERATE_ERRORS: Record<string, string> = {
  no_subscription: "You need an active plan to generate reports. Choose one on your dashboard; your draft stays saved.",
  limit_reached: "You've used all of this month's reports on your plan. Drafts stay saved; the allowance resets on the 1st (UTC).",
  profile_required: "Finish your company profile first.",
  not_signed_in: "Your session expired. Please sign in again.",
  report_not_found: "This report no longer exists.",
};

type Status = { kind: "idle" } | { kind: "working" } | { kind: "done"; url: string } | { kind: "error"; message: string };

export function ReviewStep({ draft, reportId, saveState }: StepProps) {
  const usage = useQuery(api.generation.usage);
  const missing = missingRequired(draft);
  const [previewVersion, setPreviewVersion] = useState(0);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const saved = saveState === "saved";

  async function generate() {
    setStatus({ kind: "working" });
    try {
      const res = await fetch(`/api/reports/${reportId}/pdf`, { method: "POST" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string; detail?: string | null };
        const message =
          body.error === "incomplete"
            ? `Still missing: ${body.detail ?? "required fields"}.`
            : (GENERATE_ERRORS[body.error ?? ""] ?? "The PDF couldn't be generated. Please try again in a moment.");
        setStatus({ kind: "error", message });
        return;
      }
      const url = URL.createObjectURL(await res.blob());
      setStatus({ kind: "done", url });
      window.open(url, "_blank", "noopener");
    } catch (err) {
      console.error(err);
      setStatus({ kind: "error", message: "Couldn't reach the server. Check your connection and try again." });
    }
  }

  const noPlan = usage !== undefined && usage !== null && usage.allowance === null && !usage.unlimited;

  return (
    <>
      <div className={missing.length ? "checklist checklist-missing" : "checklist"}>
        {missing.length ? (
          <>
            <p className="checklist-title">Required before generating:</p>
            <ul>
              {missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </>
        ) : (
          <p className="checklist-title">All required fields are filled in.</p>
        )}
      </div>

      {usage && (
        <p className="muted">
          {usage.unlimited ? (
            <>Unlimited test account — {usage.used} generated this month, no limit.</>
          ) : usage.allowance === null ? (
            <>
              No active plan — <Link href="/dashboard">choose a plan</Link> to generate PDFs. You can keep editing and previewing.
            </>
          ) : (
            <>
              {usage.used} of {usage.allowance} reports used this month. Regenerating a report after edits doesn&rsquo;t count again.
            </>
          )}
        </p>
      )}

      <div className="generate-bar">
        <button
          type="button"
          className="btn btn-blue"
          disabled={missing.length > 0 || !saved || status.kind === "working" || noPlan}
          onClick={() => void generate()}
        >
          {status.kind === "working" ? "Generating PDF…" : "Generate PDF"}
        </button>
        {!saved && <span className="muted">Saving your changes first…</span>}
        {status.kind === "done" && (
          <a className="btn btn-ghost" href={status.url} download>
            Download PDF
          </a>
        )}
      </div>
      {status.kind === "working" && <p className="muted">This takes 5–20 seconds.</p>}
      {status.kind === "error" && (
        <p className="error" role="alert">
          {status.message}
        </p>
      )}

      <div className="preview-head">
        <h3>Preview</h3>
        <button type="button" className="btn btn-ghost" disabled={!saved} onClick={() => setPreviewVersion((v) => v + 1)}>
          Refresh preview
        </button>
      </div>
      <iframe
        key={previewVersion}
        className="report-preview"
        title="Report preview"
        src={`/api/reports/${reportId}/preview?v=${previewVersion}`}
      />
    </>
  );
}
