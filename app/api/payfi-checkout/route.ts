import { createInvoice, fetchInvoiceStatus, parseInvoiceId, PayfiError } from "../../../lib/payfi";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

// The one backend function for Payfi checkout.
//   POST { productId }   -> creates an invoice, returns { checkout_url }
//   GET  ?invoice_id=... -> asks Payfi for the invoice status, returns { status }
// PAYFI_API_KEY is a server-side secret and is only read here.
export async function POST(req: Request) {
  const body: unknown = await req.json().catch(() => null);
  const productId = typeof body === "object" && body !== null ? (body as { productId?: unknown }).productId : null;
  try {
    const checkoutUrl = await createInvoice(productId, process.env.PAYFI_API_KEY);
    return Response.json({ checkout_url: checkoutUrl }, { headers: NO_STORE });
  } catch (err) {
    const reason = err instanceof PayfiError ? err.message : "unexpected_error";
    console.error("payfi-checkout: could not create invoice:", reason);
    return Response.json(
      { error: reason === "unknown_product" ? "unknown_product" : "checkout_unavailable" },
      { status: reason === "unknown_product" ? 400 : 502, headers: NO_STORE },
    );
  }
}

export async function GET(req: Request) {
  const invoiceId = parseInvoiceId(new URL(req.url).searchParams.get("invoice_id"));
  if (!invoiceId) return Response.json({ error: "invalid_invoice_id" }, { status: 400, headers: NO_STORE });
  try {
    return Response.json({ status: await fetchInvoiceStatus(invoiceId) }, { headers: NO_STORE });
  } catch (err) {
    console.error("payfi-checkout: could not check invoice:", err instanceof PayfiError ? err.message : "unexpected_error");
    return Response.json({ error: "status_unavailable" }, { status: 502, headers: NO_STORE });
  }
}
