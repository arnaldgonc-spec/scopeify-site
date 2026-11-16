import { auth } from "@clerk/nextjs/server";
import { ConvexError } from "convex/values";
import { fetchMutation, fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { convexOrigins } from "./escape";
import { fontCss, htmlToPdf, pagedScript } from "./pdf";
import { renderReportHtml } from "./render";

// Shared by the preview and PDF route handlers: auth, data loading, rendering and error mapping.

// The signed-in user's Convex token, matching how ConvexProviderWithClerk picks it in the browser.
export async function convexToken(): Promise<string | null> {
  const session = await auth();
  if (!session.userId) return null;
  return session.sessionClaims?.aud === "convex" ? session.getToken() : session.getToken({ template: "convex" });
}

export async function loadRenderData(id: string, token: string) {
  return fetchQuery(api.generation.renderData, { id }, { token });
}

export function renderHtml(data: Awaited<ReturnType<typeof loadRenderData>>): string {
  const { report, company, logoUrl, photos, mapUrl } = data;
  return renderReportHtml(
    { report, company, logoUrl, photos, mapUrl },
    { fontCss: fontCss(), pagedScript: pagedScript(), allowedImageOrigins: convexOrigins(process.env.NEXT_PUBLIC_CONVEX_URL) },
  );
}

// Checks and consumes the plan allowance, renders, prints, then stores the PDF against the report.
export async function generatePdf(data: Awaited<ReturnType<typeof loadRenderData>>, token: string): Promise<Uint8Array> {
  const id = data.report._id as Id<"reports">;
  await fetchMutation(api.generation.markGenerated, { id }, { token });
  const pdf = await htmlToPdf(renderHtml(data));
  const uploadUrl = await fetchMutation(api.generation.generatePdfUploadUrl, {}, { token });
  const upload = await fetch(uploadUrl, { method: "POST", headers: { "Content-Type": "application/pdf" }, body: Buffer.from(pdf) });
  if (!upload.ok) throw new Error(`PDF upload failed with ${upload.status}`);
  const { storageId } = (await upload.json()) as { storageId: Id<"_storage"> };
  await fetchMutation(api.generation.savePdf, { id, storageId }, { token });
  return pdf;
}

const ERROR_STATUS: Record<string, number> = {
  not_signed_in: 401,
  report_not_found: 404,
  profile_required: 409,
  no_subscription: 402,
  limit_reached: 402,
  incomplete: 422,
};

// Turns Convex errors into JSON the Review step can show; anything else is logged and kept generic.
export function errorResponse(err: unknown): Response {
  if (err instanceof ConvexError) {
    const raw = String(err.data);
    const colon = raw.indexOf(":");
    const code = colon === -1 ? raw : raw.slice(0, colon);
    const detail = colon === -1 ? null : raw.slice(colon + 1);
    return Response.json({ error: code, detail }, { status: ERROR_STATUS[code] ?? 400 });
  }
  console.error("Report rendering failed", err);
  return Response.json({ error: "render_failed" }, { status: 500 });
}

export function pdfFilename(reportNumber: string, client: string): string {
  const safe = `${reportNumber} ${client}`.replace(/[^A-Za-z0-9 _-]+/g, "").trim().replace(/\s+/g, "-");
  return `${safe || "inspection-report"}.pdf`;
}
