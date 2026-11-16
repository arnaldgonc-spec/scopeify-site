// Escaping for the report HTML. Every piece of user text goes through esc(); every image URL through safeImageUrl().

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function esc(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

// Paragraphs: blank lines split paragraphs, single newlines become <br>.
export function paragraphs(text: string, className = ""): string {
  const cls = className ? ` class="${esc(className)}"` : "";
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p${cls}>${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

// Only https URLs served by our own Convex deployment (or a host passed in explicitly, e.g. for the fixture) are allowed.
export function safeImageUrl(url: string | null | undefined, allowedOrigins: readonly string[]): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "data:" && /^data:image\/(png|jpeg|webp);base64,/.test(url)) return url;
    if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && parsed.hostname === "127.0.0.1")) return null;
    return allowedOrigins.includes(parsed.origin) ? parsed.href : null;
  } catch {
    return null;
  }
}

// Convex serves files from <deployment>.convex.cloud; the HTTP actions host is .convex.site.
export function convexOrigins(convexUrl: string | undefined): string[] {
  if (!convexUrl) return [];
  try {
    return [new URL(convexUrl).origin];
  } catch {
    return [];
  }
}
