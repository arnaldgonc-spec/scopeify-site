"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useConvexAuth, useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";

// Creates the draft immediately, then opens it in the wizard.
export default function NewReport() {
  const { isAuthenticated } = useConvexAuth();
  const create = useMutation(api.reports.create);
  const router = useRouter();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || started.current) return;
    started.current = true;
    create({})
      .then((id) => router.replace(`/reports/${id}/edit`))
      .catch((err: unknown) => {
        if (err instanceof ConvexError && err.data === "profile_required") {
          router.replace("/settings?welcome=1");
          return;
        }
        console.error(err);
        setError("We couldn't start a new report. Please try again.");
      });
  }, [isAuthenticated, create, router]);

  if (error) {
    return (
      <>
        <h1>Report not started.</h1>
        <p className="error">{error}</p>
        <Link className="btn" href="/dashboard">
          Back to dashboard
        </Link>
      </>
    );
  }
  return (
    <>
      <div className="spinner" aria-hidden="true" />
      <p className="muted">Starting a new report…</p>
    </>
  );
}
