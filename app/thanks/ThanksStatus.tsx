"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Shown = "pending" | "paid" | "expired" | "error";

// Shows the payment result. "paid" only ever comes from the server's check of Payfi, never from the URL.
export default function ThanksStatus({ invoiceId, initial }: { invoiceId: string; initial: Shown }) {
  const [status, setStatus] = useState<Shown>(initial);

  useEffect(() => {
    if (status === "paid" || status === "expired") return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/payfi-checkout?invoice_id=${encodeURIComponent(invoiceId)}`, { cache: "no-store" });
        const data: { status?: string } = await res.json();
        setStatus(data.status === "paid" || data.status === "expired" || data.status === "pending" ? data.status : "error");
      } catch {
        setStatus("error");
      }
    }, 5000);
    return () => clearTimeout(timer);
  }, [status, invoiceId]);

  if (status === "paid") {
    return (
      <>
        <div className="eyebrow">Payment received</div>
        <h1>Thank you, payment received.</h1>
        <p className="muted">Your payment has been confirmed.</p>
        <Link className="btn btn-blue" href="/">
          Back to Scopeify
        </Link>
      </>
    );
  }
  if (status === "expired") {
    return (
      <>
        <h1>This payment link expired.</h1>
        <p className="muted">No payment was received. You can start a new checkout from the site.</p>
        <Link className="btn" href="/">
          Back to Scopeify
        </Link>
      </>
    );
  }
  return (
    <>
      <h1>Waiting for confirmation…</h1>
      <p className="muted">
        {status === "error"
          ? "We couldn't confirm the payment just yet. We'll keep trying every few seconds."
          : "Your payment hasn't been confirmed yet. This page checks again every 5 seconds."}
      </p>
    </>
  );
}
