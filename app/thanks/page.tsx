import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { fetchInvoiceStatus, parseInvoiceId, type InvoiceStatus } from "@/lib/payfi";
import ThanksStatus from "./ThanksStatus";

// TEMPORARY: Payfi sends customers back here as /thanks?invoice_id=<id>.
export const metadata: Metadata = { title: "Payment status · Scopeify" };

export default async function ThanksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { invoice_id } = await searchParams;
  const invoiceId = parseInvoiceId(invoice_id);

  // The first check happens here on the server, so nothing is shown on the strength of the URL alone.
  let initial: InvoiceStatus | "error" = "error";
  if (invoiceId) {
    try {
      initial = await fetchInvoiceStatus(invoiceId);
    } catch {
      initial = "error";
    }
  }

  return (
    <>
      <SiteHeader />
      <main className="page-center">
        <section className="card status-card" aria-live="polite">
          {invoiceId ? (
            <ThanksStatus invoiceId={invoiceId} initial={initial} />
          ) : (
            <>
              <h1>No payment found.</h1>
              <p className="muted">This page needs a payment link from the checkout. Nothing has been charged.</p>
              <Link className="btn" href="/">
                Back to Scopeify
              </Link>
            </>
          )}
        </section>
      </main>
    </>
  );
}
