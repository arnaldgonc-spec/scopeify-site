import { readFileSync } from "node:fs";
import { join } from "node:path";
import { existsSync } from "node:fs";

// Server-only helpers: inline the fonts and Paged.js into the HTML, and print it with Chromium.

const NM = join(process.cwd(), "node_modules");
const FONTS: { family: string; pkg: string; file: string; weight: number }[] = [
  { family: "Lato", pkg: "lato", file: "lato-latin-400-normal", weight: 400 },
  { family: "Lato", pkg: "lato", file: "lato-latin-700-normal", weight: 700 },
  { family: "Lato", pkg: "lato", file: "lato-latin-900-normal", weight: 900 },
  { family: "Bebas Neue", pkg: "bebas-neue", file: "bebas-neue-latin-400-normal", weight: 400 },
  { family: "Barlow", pkg: "barlow", file: "barlow-latin-400-normal", weight: 400 },
  { family: "Barlow", pkg: "barlow", file: "barlow-latin-500-normal", weight: 500 },
  { family: "Barlow", pkg: "barlow", file: "barlow-latin-600-normal", weight: 600 },
  { family: "Barlow", pkg: "barlow", file: "barlow-latin-700-normal", weight: 700 },
];

let cachedFontCss: string | null = null;
let cachedPaged: string | null = null;

// @font-face rules with the woff2 files inlined as base64, so rendering never fetches fonts.
export function fontCss(): string {
  cachedFontCss ??= FONTS.map(({ family, pkg, file, weight }) => {
    const data = readFileSync(join(NM, "@fontsource", pkg, "files", `${file}.woff2`)).toString("base64");
    return `@font-face{font-family:"${family}";font-weight:${weight};font-style:normal;font-display:block;src:url(data:font/woff2;base64,${data}) format("woff2");}`;
  }).join("\n");
  return cachedFontCss;
}

export function pagedScript(): string {
  cachedPaged ??= readFileSync(join(NM, "pagedjs", "dist", "paged.polyfill.min.js"), "utf8");
  return cachedPaged;
}

const LOCAL_CHROME = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];

const RENDER_TIMEOUT_MS = 45_000;

// Prints the report HTML at 720 × 960 pt. Uses @sparticuz/chromium on Vercel, local Chrome in development.
export async function htmlToPdf(html: string): Promise<Uint8Array> {
  const puppeteer = await import("puppeteer-core");
  const onVercel = !!process.env.VERCEL;
  let executablePath: string;
  let args: string[] = [];
  if (onVercel) {
    const chromium = (await import("@sparticuz/chromium")).default;
    executablePath = await chromium.executablePath();
    args = chromium.args;
  } else {
    const found = LOCAL_CHROME.find((p) => p && existsSync(p));
    if (!found) throw new Error("No local Chrome found. Install Chrome or set CHROME_PATH.");
    executablePath = found;
  }

  const browser = await puppeteer.launch({ executablePath, args, headless: true });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(Number(process.env.RENDER_TIMEOUT_MS) || RENDER_TIMEOUT_MS);
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(String(err)));
    page.on("console", (msg) => msg.type() === "error" && pageErrors.push(msg.text()));
    await page.setContent(html, { waitUntil: "load" });
    try {
      await page.waitForFunction("window.__reportReady === true");
    } catch (err) {
      throw new Error(`Report layout did not finish: ${pageErrors.join(" | ") || String(err)}`);
    }
    return await page.pdf({ width: "720pt", height: "960pt", printBackground: true, preferCSSPageSize: true });
  } finally {
    await browser.close();
  }
}
