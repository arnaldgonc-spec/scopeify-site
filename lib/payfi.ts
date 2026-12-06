// TEMPORARY: Payfi crypto checkout (Solana). Added as one self-contained change so it can be reverted.
// Everything here runs on the server only. The API key is read from the PAYFI_API_KEY environment
// variable and is never sent to the browser.

const PAYFI_BASE = "https://pewruqgbiblmaedbkkuf.supabase.co/functions/v1";
const SITE_URL = "https://www.tryscopeify.com";

// The server is the only place prices live. The browser sends a product id and nothing else.
export const PAYFI_PRODUCTS = {
  Test_product: { name: "Test_product", amount: "1.99" },
} as const;

export type PayfiProductId = keyof typeof PAYFI_PRODUCTS;

export function getPayfiProduct(id: unknown) {
  if (typeof id !== "string" || !Object.hasOwn(PAYFI_PRODUCTS, id)) return null;
  return PAYFI_PRODUCTS[id as PayfiProductId];
}

export type InvoiceStatus = "pending" | "paid" | "expired";

// Payfi sends the customer back as /thanks?invoice_id=<id>. Only plain id characters are accepted.
export function parseInvoiceId(value: unknown): string | null {
  return typeof value === "string" && /^[A-Za-z0-9._-]{1,128}$/.test(value) ? value : null;
}

export class PayfiError extends Error {}

// Creates the invoice and returns Payfi's hosted payment page address.
export async function createInvoice(productId: unknown, apiKey: string | undefined): Promise<string> {
  const product = getPayfiProduct(productId);
  if (!product) throw new PayfiError("unknown_product");
  if (!apiKey) throw new PayfiError("not_configured");

  const res = await fetch(`${PAYFI_BASE}/create-invoice`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: product.amount,
      currency: "USD",
      order_id: `${product.name}-${crypto.randomUUID().slice(0, 8)}`,
      success_url: `${SITE_URL}/thanks`,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new PayfiError(`create_invoice_http_${res.status}`);

  const data: unknown = await res.json().catch(() => null);
  const url = typeof data === "object" && data !== null ? (data as { checkout_url?: unknown }).checkout_url : null;
  // Only ever send the customer to a secure address.
  if (typeof url !== "string" || !url.startsWith("https://")) throw new PayfiError("bad_create_invoice_response");
  return url;
}

// Asks Payfi whether an invoice has been paid. Never trusts anything from the browser.
export async function fetchInvoiceStatus(invoiceId: string): Promise<InvoiceStatus> {
  const res = await fetch(`${PAYFI_BASE}/invoice-status?id=${encodeURIComponent(invoiceId)}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new PayfiError(`invoice_status_http_${res.status}`);
  const data: unknown = await res.json().catch(() => null);
  const status = typeof data === "object" && data !== null ? (data as { status?: unknown }).status : null;
  if (status === "pending" || status === "paid" || status === "expired") return status;
  throw new PayfiError("bad_invoice_status_response");
}
