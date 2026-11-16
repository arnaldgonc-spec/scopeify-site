import { convexToken, errorResponse, generatePdf, loadRenderData, pdfFilename } from "@/lib/report/server";

export const runtime = "nodejs";
export const maxDuration = 60;

function pdfResponse(pdf: Uint8Array | ArrayBuffer, filename: string, download: boolean): Response {
  return new Response(pdf as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

// POST: "Generate PDF" — always renders a fresh copy (counts against the plan on first generation only).
export async function POST(_req: Request, ctx: RouteContext<"/api/reports/[id]/pdf">) {
  const { id } = await ctx.params;
  const token = await convexToken();
  if (!token) return Response.json({ error: "not_signed_in" }, { status: 401 });
  try {
    const data = await loadRenderData(id, token);
    const pdf = await generatePdf(data, token);
    return pdfResponse(pdf, pdfFilename(data.report.reportNumber, data.report.client?.company ?? ""), false);
  } catch (err) {
    return errorResponse(err);
  }
}

// GET (?download=1): serves the stored PDF when it is newer than the last edit, otherwise regenerates it.
export async function GET(req: Request, ctx: RouteContext<"/api/reports/[id]/pdf">) {
  const { id } = await ctx.params;
  const download = new URL(req.url).searchParams.get("download") === "1";
  const token = await convexToken();
  if (!token) return Response.json({ error: "not_signed_in" }, { status: 401 });
  try {
    const data = await loadRenderData(id, token);
    const filename = pdfFilename(data.report.reportNumber, data.report.client?.company ?? "");
    if (data.pdfUrl) {
      const stored = await fetch(data.pdfUrl);
      if (stored.ok) return pdfResponse(await stored.arrayBuffer(), filename, download);
    }
    return pdfResponse(await generatePdf(data, token), filename, download);
  } catch (err) {
    return errorResponse(err);
  }
}
