import { convexOrigins } from "@/lib/report/escape";
import { convexToken, errorResponse, loadRenderData, renderHtml } from "@/lib/report/server";

export const runtime = "nodejs";

// Live preview for the Review step: the exact HTML the PDF is printed from. Never counts against the plan.
export async function GET(_req: Request, ctx: RouteContext<"/api/reports/[id]/preview">) {
  const { id } = await ctx.params;
  const token = await convexToken();
  if (!token) return new Response("Please sign in again.", { status: 401 });
  try {
    const html = renderHtml(await loadRenderData(id, token));
    const images = convexOrigins(process.env.NEXT_PUBLIC_CONVEX_URL).join(" ");
    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        // The page only needs its own inline script/styles, inlined fonts and images from our Convex storage.
        "Content-Security-Policy": `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: ${images}; frame-ancestors 'self'`,
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
