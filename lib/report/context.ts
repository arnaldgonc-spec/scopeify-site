import type { Doc } from "../../convex/_generated/dataModel";
import type { Defect } from "../../convex/schema";
import { STANDARDS, type Standard } from "../standards";
import {
  citedReferences,
  computeRating,
  defectRefs,
  photoNumbers,
  type ContentsEntry,
  type RatingResult,
} from "./derive";
import { esc, paragraphs, safeImageUrl } from "./escape";
import { prefillSections, type ReportSections } from "./prefill";

export type ReportData = Omit<Doc<"reports">, "_id" | "_creationTime" | "clerkUserId" | "companyId" | "updatedAt" | "status">;
export type CompanyData = Omit<Doc<"companies">, "_id" | "_creationTime" | "clerkUserId" | "nextReportNumber" | "updatedAt">;
export interface PhotoData {
  _id: string;
  url: string | null;
  location: string;
  subject: string;
  defectId?: string;
}

export interface RenderInput {
  report: ReportData;
  company: CompanyData;
  logoUrl: string | null;
  photos?: PhotoData[];
  mapUrl?: string | null;
}

export interface Photo extends PhotoData {
  no: string; // "01"
  src: string | null; // checked URL
}

// Everything the page builders share, derived once.
export interface Ctx {
  r: ReportData;
  c: CompanyData;
  s: ReportSections; // report sections, falling back to the company defaults
  rating: RatingResult | null;
  clientName: string;
  address: string;
  logo: string | null;
  cover: Photo | null;
  mapSrc: string | null;
  defects: (Defect & { ref: string })[]; // titled defects only, in D order
  refOf: Map<string, string>;
  photos: Photo[];
  photosOf: (defectId: string) => Photo[];
  contextPhotos: Photo[];
  cited: { reference: Standard; appliedTo: string }[];
  standardOf: Map<string, Standard>;
  contents: ContentsEntry[];
  sectionNo: (key: string) => string | null;
}

export function buildCtx(input: RenderInput, allowedOrigins: readonly string[]): Omit<Ctx, "contents" | "sectionNo"> {
  const { report: r, company: c } = input;
  const base = prefillSections(c.defaults);
  const s = {
    ...base,
    ...Object.fromEntries(Object.entries(r).filter(([key, value]) => key in base && value !== undefined)),
  } as typeof base;

  const titled = s.defects.filter((d) => d.title.trim());
  const refOf = defectRefs(titled);
  const defects = titled.map((d) => ({ ...d, ref: refOf.get(d.id)! })).sort((a, b) => a.ref.localeCompare(b.ref));

  const numbers = photoNumbers(input.photos ?? []);
  const photos: Photo[] = (input.photos ?? []).map((p) => ({ ...p, no: numbers.get(p._id)!, src: safeImageUrl(p.url, allowedOrigins) }));
  const photosOf = (defectId: string) => photos.filter((p) => p.defectId === defectId && p.src);
  const contextPhotos = photos.filter((p) => p.src && (!p.defectId || !refOf.has(p.defectId)));

  const custom: Standard[] = s.customReferences
    .filter((x) => x.code.trim())
    .map((x) => ({ id: x.id, code: x.code, title: x.title, summary: x.summary, publisher: x.publisher }));
  const library = [...STANDARDS, ...custom];
  const cited = citedReferences(
    library,
    defects,
    refOf,
    s.assessment.filter((a) => a.attribute.trim() && (a.observed.trim() || a.status)).flatMap((a) => a.referenceIds),
  );

  return {
    r,
    c,
    s,
    rating: computeRating(r.rating?.factors ?? []),
    clientName: r.client?.company.trim() ?? "",
    address: join([r.property?.address, r.property?.city, join([r.property?.state, r.property?.zip], " ")], ", "),
    logo: safeImageUrl(input.logoUrl, allowedOrigins),
    cover: photos.find((p) => p._id === r.coverPhotoId && p.src) ?? null,
    mapSrc: safeImageUrl(input.mapUrl ?? null, allowedOrigins),
    defects,
    refOf,
    photos: photos.filter((p) => p.src),
    photosOf,
    contextPhotos,
    cited,
    standardOf: new Map(library.map((x) => [x.id, x])),
  };
}

// ---- small HTML helpers shared by the page builders ----

export const join = (parts: (string | undefined | false)[], sep: string) =>
  parts.map((p) => (typeof p === "string" ? p.trim() : "")).filter(Boolean).join(sep);

export function formatDate(iso: string | undefined): string {
  if (!iso) return "";
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
}

export function sectionOpen(entry: ContentsEntry, opts: { appendix?: boolean; continued?: boolean; title?: string } = {}): string {
  const eyebrow = `${opts.appendix ? "Appendix" : "Section"} ${entry.number}${opts.continued ? " · Continued" : ""}`;
  return `<p class="eyebrow">${esc(eyebrow)}</p><h1 class="title">${esc(opts.title ?? entry.title)}</h1>`;
}

export const label = (text: string) => `<p class="label">${esc(text)}</p>`;

export function callout(title: string, text: string): string {
  return text.trim() ? `<div class="callout">${label(title)}${paragraphs(text)}</div>` : "";
}

export function bullets(items: string[], twoCol = false): string {
  const kept = items.map((i) => i.trim()).filter(Boolean);
  if (!kept.length) return "";
  return `<ul class="bullets${twoCol ? " two-col" : ""}">${kept.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
}

export function photoFrame(photo: Photo, className: string): string {
  return `<figure class="${className}"><img src="${esc(photo.src)}" alt=""><span class="photo-tag">Photo ${esc(photo.no)}</span></figure>`;
}

export function refList(ids: readonly string[], refOf: Map<string, string>): string {
  return ids.map((id) => refOf.get(id)).filter(Boolean).sort().join(", ") || "—";
}
