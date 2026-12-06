import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { GET, POST } from "../app/api/payfi-checkout/route";
import { getPayfiProduct, parseInvoiceId } from "../lib/payfi";

const KEY = "pk_test_not_a_real_key";
const fetchMock = vi.fn();

beforeEach(() => {
  process.env.PAYFI_API_KEY = KEY;
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete process.env.PAYFI_API_KEY;
});

const post = (body: unknown) =>
  POST(new Request("http://localhost/api/payfi-checkout", { method: "POST", body: JSON.stringify(body) }));
const get = (qs: string) => GET(new Request(`http://localhost/api/payfi-checkout${qs}`));
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });

describe("product lookup", () => {
  test("only known products resolve, with the price held on the server", () => {
    expect(getPayfiProduct("Test_product")).toEqual({ name: "Test_product", amount: "1.99" });
    expect(getPayfiProduct("test_product")).toBeNull();
    expect(getPayfiProduct("toString")).toBeNull();
    expect(getPayfiProduct("__proto__")).toBeNull();
    expect(getPayfiProduct(5)).toBeNull();
  });

  test("invoice ids accept plain ids only", () => {
    expect(parseInvoiceId("inv_123-abc.X")).toBe("inv_123-abc.X");
    expect(parseInvoiceId("")).toBeNull();
    expect(parseInvoiceId("a/b")).toBeNull();
    expect(parseInvoiceId("a&id=b")).toBeNull();
    expect(parseInvoiceId("x".repeat(129))).toBeNull();
    expect(parseInvoiceId(null)).toBeNull();
  });
});

describe("POST: create invoice", () => {
  test("calls Payfi with the server's price and returns only the checkout url", async () => {
    fetchMock.mockResolvedValue(json({ invoice_id: "inv_1", checkout_url: "https://pay.example/inv_1" }));
    // A price sent by the browser must be ignored.
    const res = await post({ productId: "Test_product", amount: "0.01", price: 0.01 });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ checkout_url: "https://pay.example/inv_1" });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://pewruqgbiblmaedbkkuf.supabase.co/functions/v1/create-invoice");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" });
    const sent = JSON.parse(init.body);
    expect(sent).toMatchObject({ amount: "1.99", currency: "USD", success_url: "https://www.tryscopeify.com/thanks" });
    expect(sent.order_id).toMatch(/^Test_product-/);
  });

  test("rejects unknown products without calling Payfi", async () => {
    const res = await post({ productId: "Something_else" });
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("fails safely when the key is missing", async () => {
    delete process.env.PAYFI_API_KEY;
    const res = await post({ productId: "Test_product" });
    expect(res.status).toBe(502);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("never sends the customer to a non-https address", async () => {
    fetchMock.mockResolvedValue(json({ invoice_id: "inv_1", checkout_url: "javascript:alert(1)" }));
    expect((await post({ productId: "Test_product" })).status).toBe(502);
  });

  test("a Payfi error does not leak the key or upstream details", async () => {
    fetchMock.mockResolvedValue(json({ error: "bad key " + KEY }, 401));
    const res = await post({ productId: "Test_product" });
    expect(res.status).toBe(502);
    expect(JSON.stringify(await res.json())).not.toContain(KEY);
  });
});

describe("GET: invoice status", () => {
  test.each(["pending", "paid", "expired"])("passes through %s", async (status) => {
    fetchMock.mockResolvedValue(json({ status }));
    const res = await get("?invoice_id=inv_1");
    expect(await res.json()).toEqual({ status });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://pewruqgbiblmaedbkkuf.supabase.co/functions/v1/invoice-status?id=inv_1",
    );
  });

  test("an unexpected status is never treated as paid", async () => {
    fetchMock.mockResolvedValue(json({ status: "PAID!!" }));
    const res = await get("?invoice_id=inv_1");
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "status_unavailable" });
  });

  test("a Payfi outage is never treated as paid", async () => {
    fetchMock.mockResolvedValue(json({}, 500));
    expect((await get("?invoice_id=inv_1")).status).toBe(502);
  });

  test("bad ids are rejected without calling Payfi", async () => {
    expect((await get("")).status).toBe(400);
    expect((await get("?invoice_id=a%2Fb")).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
