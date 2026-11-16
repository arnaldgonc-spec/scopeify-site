"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

function formatDate(iso: string) {
  if (!iso) return "";
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" });
}

export default function ReportsList() {
  const reports = useQuery(api.reports.list);
  const usage = useQuery(api.generation.usage);
  const duplicate = useMutation(api.reports.duplicate);
  const remove = useMutation(api.reports.remove);
  const router = useRouter();
  const [busy, setBusy] = useState<Id<"reports"> | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(id: Id<"reports">, action: () => Promise<unknown>, failure: string) {
    setBusy(id);
    setError(null);
    try {
      await action();
    } catch (err) {
      console.error(err);
      setError(failure);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="card reports-card">
      <div className="reports-head">
        <h2>Reports</h2>
        <Link className="btn btn-blue" href="/reports/new">
          + New report
        </Link>
      </div>
      {usage?.allowance != null && (
        <p className="usage">
          <strong>
            {usage.used} of {usage.allowance}
          </strong>{" "}
          reports used this month
          <span className="usage-bar" aria-hidden="true">
            <span style={{ width: `${Math.min(100, (usage.used / usage.allowance) * 100)}%` }} />
          </span>
        </p>
      )}
      {error && <p className="error">{error}</p>}
      {reports === undefined ? (
        <p className="muted">Loading reports…</p>
      ) : reports.length === 0 ? (
        <p className="muted">No reports yet. Start one on site — drafts save as you go and are free.</p>
      ) : (
        <ul className="report-list">
          {reports.map((r) => (
            <li key={r._id} className="report-row">
              <div className="report-main">
                <Link href={`/reports/${r._id}/edit`} className="report-title">
                  {r.property || "Untitled property"}
                </Link>
                <span className="muted">
                  {[r.client, r.reportNumber, formatDate(r.dateIssued)].filter(Boolean).join(" · ")}
                </span>
              </div>
              <span className={`badge ${r.status === "draft" ? "badge-draft" : ""}`}>
                {r.status === "draft" ? "Draft" : "Generated"}
              </span>
              <div className="report-actions">
                <Link className="btn btn-ghost" href={`/reports/${r._id}/edit`}>
                  Edit
                </Link>
                {r.status === "generated" && (
                  <a className="btn btn-ghost" href={`/api/reports/${r._id}/pdf?download=1`}>
                    Download PDF
                  </a>
                )}
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={busy === r._id}
                  onClick={() =>
                    run(r._id, async () => router.push(`/reports/${await duplicate({ id: r._id })}/edit`), "Couldn't duplicate the report.")
                  }
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-danger"
                  disabled={busy === r._id}
                  onClick={() => {
                    if (!window.confirm(`Delete report ${r.reportNumber}${r.property ? ` for ${r.property}` : ""}? This can't be undone.`)) return;
                    void run(r._id, () => remove({ id: r._id }), "Couldn't delete the report.");
                  }}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
