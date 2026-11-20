# Build prompt: the Scopeify app

Paste everything below the line into a coding agent (Claude Code, Cursor, etc.) running inside the
`scopeify-site` repository, on the `auth-payments` branch (or `main` once that branch is merged).

---

You are building the core product of **Scopeify**, a B2B SaaS for **US commercial roofing contractors**.
A contractor finishes a roof inspection, uploads their photos and field notes, enters their own scope and
prices, and Scopeify turns it into a **client-ready commercial roof condition report PDF** plus a **drafted
follow-up email** for the property manager, instead of hours of manual write-up.

**The PDF must look like `docs/reference/inspection-report-reference.pdf`** (a 34-page sample report for a
fictional "Lakeview Industrial Park" job; open it and study every page before you start). Real reports use the
contractor's own uploaded photos where the sample shows "PHOTO SPACE" boxes, and the contractor's own data
everywhere else. Section 5 describes exactly what it contains and how to produce it.

Work in small, verifiable milestones (listed at the end). After each milestone the app must build, all
tests must pass, and nothing that already works may break.

## 1. What already exists (do not rebuild, do not break)

This repo is a Next.js 16 app deployed on Vercel at **www.tryscopeify.com**:

| Piece | Where | Notes |
|---|---|---|
| Marketing page | `public/index.html`, served at `/` via a rewrite in `next.config.ts` | Hand-built static HTML. Only touch it if a milestone says so. |
| Auth | Clerk v7 (Core 3). `proxy.ts` (Next 16's renamed middleware), `app/sign-in`, `app/sign-up`, `app/layout.tsx` | `/` is deliberately skipped by Clerk in `proxy.ts`. `/dashboard` and `/checkout` are protected. |
| Database | Convex. `convex/schema.ts`, `convex/auth.config.ts` (Clerk native Convex integration, `applicationID: "convex"`) | Clerk user ID = `identity.subject`. |
| Payments | Stripe **Managed Payments** subscriptions. `convex/billing.ts` (`createCheckoutSession`, `handleStripeWebhook`, `createStripeProducts`), `convex/http.ts` (`POST /stripe/webhook`), `convex/subscriptions.ts` (`mine`, `hasLiveSubscription`, `saveFromStripe`) | Stripe API version `2026-02-25.preview` is required for Managed Payments; keep it. Never add `automatic_tax`, `tax_id_collection`, `payment_method_types` or `invoice_creation` to Checkout. |
| Plans | `lib/plans.ts` | Starter / Crew / Volume = **10 / 20 / 30 reports per month**, $85 / $100 / $120 monthly or $699 / $899 / $999 yearly. `PLANS[plan].reports` is the monthly report allowance. |
| Pages | `app/checkout`, `app/dashboard` (`Dashboard.tsx` shows plan status or a plan picker) | Styling is plain CSS in `app/globals.css` (no Tailwind). |
| Tests | `tests/payments.test.ts` (Vitest + `convex-test`, Stripe faked) | `npm test`, `npm run typecheck`. |
| Build | `vercel.json` runs `npx convex deploy --cmd 'npm run build'` | Convex functions deploy with every Vercel build. |

Before writing code:
- Read `README.md` in this repo.
- **Next.js 16 has breaking changes from what you may know.** Read the relevant guide in
  `node_modules/next/dist/docs/` before using an API (route handlers, `proxy.ts`, async `params`/`searchParams`).
- Clerk is v7 / Core 3: use `<Show when="signed-in">` / `<Show when="signed-out">`. `<SignedIn>`/`<SignedOut>` are
  still exported but **throw an error when rendered**. Check installed type definitions when unsure.
- For Convex, use the official patterns: `query`/`mutation`/`action`, `internal*` for anything not called by the
  browser, `"use node"` only in files that need Node APIs (actions only), file storage via `ctx.storage`.

## 2. Reference implementation to port from

An earlier prototype lives in the GitHub repo `arnaldgonc-spec/Scopeify-MVP` (Next.js + Supabase + Groq).
Do **not** copy its stack (no Supabase, no Groq). Do reuse these ideas and code where they fit:

- `lib/types.ts`: the field lists for company, roof data, scope, line items, payment terms and warranty.
  Use them as the starting point for the Convex schema below.
- `lib/templates/render.ts` + `lib/templates/types.ts` + `public/proposal-template.html`: an HTML report
  renderer with section functions (cover, scope, photos, pricing, warranty, terms, signature) and safe escaping
  helpers (`esc`, `safeUrl`, `cssSafe`). Port the escaping discipline; the layout itself must be rebuilt to match
  the reference PDF.
- `app/api/quick-estimate/generate-pdf/route.ts`: a working Puppeteer + `@sparticuz/chromium` PDF pipeline on
  Vercel (`runtime = "nodejs"`, `maxDuration = 60`, local Chrome fallback for development).
- `components/ProposalForm/steps/*`: the multi-step form flow and the option lists (manufacturers, warranty
  terms, membrane types). Rebuild the UI to this spec, but keep the option lists.

**Do not port** `lib/estimator.ts`, `lib/pricing.ts` or the material-price research: Scopeify no longer
estimates prices. The contractor enters their own.

## 3. Non-negotiable product rules

1. **The AI never invents facts.** Findings, measurements, quantities, prices, ratings, statuses, code references,
   warranty terms and credentials come only from what the user entered or picked. The AI may only *organize and
   phrase* that material into narrative paragraphs. Anything missing is shown to the user as a gap, never filled
   with a guess.
2. **No AI photo analysis.** Photos are never sent to the AI. Captions, locations and links to defects are written
   by the user; the AI only sees the text the user entered.
3. **The user reviews everything before it leaves.** Every AI-written text is editable before the PDF is generated.
   The PDF and email carry no "AI-generated" filler and no placeholder text.
4. **Prices are the contractor's own.** Nothing is estimated.
5. **Fast by default.** Most of the reference report is company boilerplate (methodology, limitations, warranty
   wording, terms, next steps). Store it once in the company profile, prefill every new report from it, and let the
   user override per report. Every report section is optional except those marked required in 5.3, and omitted
   sections disappear cleanly (no empty headings, the contents page and section numbers adapt).
6. **Works on a phone on a roof.** Mobile-first layouts, large tap targets, autosave, and resilient photo uploads.
7. **Lean.** No new services beyond those listed here. Prefer Convex for data, files and background work.

## 4. Users, access and limits

- One Clerk user = one company account (team seats are out of scope).
- A signed-in user **without** a live subscription can complete their company profile and view the dashboard,
  but cannot generate a report. Show the existing plan picker instead.
- **Report allowance:** a report counts against the plan the first time its PDF is generated
  (`firstGeneratedAt`). Regenerating the same report after edits does not count again. The allowance resets each
  calendar month (UTC). Drafts are free and unlimited. Enforce the limit **on the server** inside the Convex
  function that marks a report as generated, and show "X of N reports used this month" on the dashboard.
- Every Convex query and mutation must check `ctx.auth.getUserIdentity()` and that the document belongs to that
  user. File storage IDs must also be ownership-checked before serving URLs. Write tests for this.

## 5. The core flow

### 5.1 Company profile and defaults (first-run onboarding, editable later at `/settings`)
**Company:** name, logo (upload), phone, email, website, address, state, "in business since" year, license
number + expiry, insurance summary (e.g. "$2M GL / $1M Auto", "Certificates on request"), certifications with
numbers (e.g. "GAF Master Select", "IIBEC RRO No. 14882"), and the estimator/inspector signature block (name,
title, phone, email). Require only company name and inspector name to continue.

**Default texts** (each optional, prefilled into new reports, editable per report). Seed sensible starter
wording the user can edit, modelled on the reference PDF:
methodology; limitations & exclusions (list of bold title + text); disclosure of interest; warranty "what it
covers", "what it does not cover" and "documentation provided at completion" (list); next steps (up to 4 cards,
title + text); re-inspection text; pricing note; invoice terms; terms sections ("Use of this report",
"Pricing & works", "Not included in this proposal", "Acceptance"); warranty defaults (manufacturer NDL years +
note, workmanship years + note, leak response years + note).

### 5.2 Saved price list (`/settings/prices`)
Reusable items: title, description, unit (SF, LF, No., LS, TN, GAL, square), unit price. Used to fill line
items quickly. Optional.

### 5.3 New report wizard (`/reports/new` → `/reports/[id]/edit`)
A report is created as a **draft** immediately and **autosaves** on every change (debounced), so a dropped
connection loses nothing. Steps, with a visible step bar, back/next, and free navigation between steps.
**Required to generate:** client name, property address, inspection date, roof area and system, a condition
rating, and at least one defect. Everything else is optional.

1. **Client & property**: client company, contact name, role, phone, email, property address, valid-for days
   (default 30), report date issued.
2. **Instruction & scope** (reference section 01): instructed by (name, role, company), date of instruction +
   note, date/time of inspection + weather note, last measurable rainfall + note, areas surveyed + note,
   occupancy at time + note, reason for inspection & background (paragraph + bullet list), agreed scope of
   inspection (bullet list), methodology, limitations & exclusions, disclosure of interest (prefilled), and the
   inspector block (name, license, certifications, insurance; prefilled from the profile).
3. **Roof details & condition rating**: roof system description (e.g. "Ballasted EPDM"), area (SF), and the
   **condition rating** built from six weighted factors exactly as in reference Appendix B: membrane integrity
   25%, insulation & substrate 25%, drainage performance 15%, details & terminations 15%, code compliance 10%,
   safety provisions 10%. For each factor the user enters a score 0–10 and a short basis. Weights are editable but
   must total 100%. **Rating = weighted total rounded to the nearest 0.5** (shown on a 0–10 scale) with label bands:
   9–10 Excellent, 7–8.9 Good, 5–6.9 Fair, 3–4.9 Marginal, 0–2.9 Poor. (Note: the reference sample shows a weighted
   total of 1.75 "scaled" to 2.5; do not copy that inconsistency. Use the rule above and show the same numbers on
   the cover, executive summary and Appendix B.)
4. **Assessment checklist** (reference section 03 "Preliminary assessment"): a table grouped into Assembly,
   Drainage, Perimeter & details, Safety & ancillary. Prefill the rows used in the reference (roof system type,
   membrane thickness, estimated age, deck, insulation, insulation moisture, wet area extent, attachment method,
   vapor retarder; roof slope, ponding, primary drains, secondary drainage, strainer baskets, drain line flow test;
   base flashing height, parapet termination, perimeter edge metal, coping, penetrations, expansion joint; roof
   access, skylights, walkway protection, rooftop equipment, lightning protection, hazardous materials). Each row:
   observed/measured, requirement, reference (picked from the standards library, 5.5), status (PASS, FAIL,
   MARGINAL, RECORD, N/A) with an optional status note such as "11 of 14". Rows can be added, removed and reordered;
   empty rows are not printed.
5. **Photos**: upload many at once from camera or gallery. **Resize in the browser before upload** (longest edge
   2000 px, JPEG quality around 0.82, keep EXIF orientation), then upload to Convex storage with progress and
   per-photo retry. For each photo the user writes a **location** (e.g. "North bay, core C1") and a **subject**
   caption, and links it to one defect or marks it **Context** (general site photo). Drag to reorder: this order
   gives the photo numbers (Photo 01, 02, …). One photo is the cover photo.
6. **Defects** (reference section 05): each defect has title, priority (P1 Immediate within 30 days, P2 within
   12 months, P3 within 3 years, P4 monitor), category (Water ingress, Non-compliant, Maintenance, Height safety),
   location, observation, assessed cause, recommendation, references (from the standards library), quantities
   (item, qty, unit rows), linked photos (the first one is the defect's featured photo), and for the scope-of-works
   table: trade, works required (short), quantity summary, and indicative cost **or** "included in D-xx".
   Defect references **D-01, D-02…** are assigned automatically in priority order (then user order) and used
   consistently on the map, scope table, investment table and photo index.
7. **Roof map** (reference section 04): upload a roof image (satellite screenshot, drawing or photo), then tap to
   place markers stored as **percentage coordinates** (x, y in 0–100) so they render identically in the browser and
   PDF. Marker types: defect pin (shows the D number, colored by its priority), primary roof drain, core cut
   (with label, e.g. "C1 · WET"), interior water entry (labelled triangle, e.g. "L1"), and text label. Optional
   north arrow and a "reading the map" note. The legend is built from the marker types used. (Drawing lines,
   hatched zones and slope arrows like the sample's vector map is out of scope.)
8. **Options & investment** (reference sections 07 and 08):
   - **Remediation options** (0–3, e.g. A Repair, B Phased, C Full replacement), one marked recommended. Each has a
     short description and, for the comparison table, the rows used in the reference: scope, initial cost,
     total over 10 years, expected life, warranty, findings resolved, code compliance, insurance position, tenant
     disruption, risk. The executive summary's financial summary table is built from these (option, indicative
     cost, expected service life, warranty position).
   - **Recommended scope line items**: title, description, quantity + unit, which defects it resolves (multi-pick of
     D refs), amount. Total investment is computed.
   - **Payment terms**: deposit / progress / final percentages (must total 100) each with a short note.
   - **Optional upgrades & alternates**: title, description, resolves (D refs), add-to-contract amount.
9. **Warranty, credentials, conclusion & terms** (reference sections 09, 10 and Appendix D): warranty cards and
   texts (prefilled), credentials to show, conclusion lead + body + recommendation callout (AI-draftable, 6.1),
   next steps, re-inspection text, pricing note, terms sections (prefilled).
10. **Review & generate**: completeness checklist (missing required fields block generation; missing optional
    ones are listed as warnings), AI drafting (6.1) with every text editable, a live HTML preview that matches the
    PDF, and "Generate PDF", which checks the plan allowance, then renders and stores the PDF.

### 5.4 The report PDF (match `docs/reference/inspection-report-reference.pdf`)
**Page size:** 720 × 960 pt (10 × 13.333 in), exactly as the reference. **Fonts** (embed them with the renderer,
never fetch them at render time): **Lato** for the header band, cover and plate headings; **Bebas Neue** for
section titles and large numbers; **Barlow** (regular, medium, semibold, bold) for body text, tables and labels.
All three are SIL Open Font License fonts; install them as packages (e.g. `@fontsource/lato`,
`@fontsource/bebas-neue`, `@fontsource/barlow`) and inline them into the rendered HTML.

**Colors** (sampled from the reference):
header navy `#0e2339`; accent blue `#57aed6` (stripe under the header band, left bar on content cards, KPI card
top bars); teal divider `#36b9ae` (vertical bar between "SCOPEIFY" and the page title); page background
`#edf5f9`; section title navy `#1b2a5e`; eyebrow blue `#2b84b4`; callout background `#eef1f5` with a navy
`#1b2a5e` left border; priority P1 red `#c8372b`, P2 amber `#c0872e`, P3 blue `#3e6b9e`, P4 grey `#7e8b9c`;
priority band backgrounds P1 `#faedeb`, P2 `#fbf3e6`. Status badges are outlined: FAIL red, MARGINAL amber,
PASS green, RECORD and N/A grey.

**Page frame on every page:** navy header band with "SCOPEIFY" wordmark, teal divider and the page's section name
in caps (e.g. "EXECUTIVE SUMMARY", "DEFECT REGISTER", "ASSESSMENT CONTINUED"), the report number on the right; a
second row with the contractor company name (left) and client name (right); the blue stripe; content in a white
rounded card with the blue left bar; footer with company name, "INSPECTION REPORT {number} · {CLIENT}" and
"NN / TT" page numbers. Section openings use a letter-spaced grey eyebrow ("SECTION 05", "APPENDIX A",
"SECTION 05 · CONTINUED") over a Bebas Neue title with a rule beneath. Callouts use the uppercase letter-spaced
label style ("HOW TO USE THIS DOCUMENT", "DISCLOSURE OF INTEREST", "READING THE MAP", "ASSESSMENT",
"RECOMMENDATION", "ACCEPTANCE").

**Pages, in order** (omit any whose data is empty; renumber sections so there are no gaps):
1. **Cover**: cover photo with a navy caption strip ("COMMERCIAL ROOFING & WATERPROOFING" or the company's
   tagline), eyebrow "COMMERCIAL ROOF CONDITION INSPECTION REPORT", client name in large caps, property address,
   stat line ("42,800 SQ FT BALLASTED EPDM · 14 DEFECTS RECORDED · CONDITION 2.5 / 10"), three KPI cards (area +
   system, defects recorded, condition rating), a meta card (report #, date issued, prepared by, valid for), the
   company block (name, phone · email, license; plus the company logo if uploaded) and "GENERATED WITH SCOPEIFY".
2. **Contents**: two-column numbered list of the included sections and appendices, the "How to use this document"
   callout, and a KPI strip (defects recorded, immediate P1 count, photographs, standards cited, report pages).
3. **01 Inspection instructions & scope**, then **Methodology / Limitations / Disclosure / Inspector**
   continuation page, as in the reference.
4. **02 Executive summary**: bold lead paragraph; overall condition rating box (big Bebas number, "/ 10", label in
   its color, one-line meaning); rating scale table with the current band in bold; defects by priority (P1–P4
   badges with counts and total); defects by category as horizontal bars colored like the reference; "Summary of
   findings" paragraphs; financial summary table with the RECOMMENDED badge; "Prepared for" / "Prepared by".
5. **03 Preliminary assessment**: grouped table (attribute, observed / measured, requirement, reference, status
   badge), continuing across pages with the "ASSESSMENT CONTINUED" header, plus the optional assessment-notes
   callout.
6. **04 Annotated roof map**: intro text, roof image with markers, legend, optional north arrow, and the "Reading
   the map" callout.
7. **05 Defect register**: one card per defect in D order, with a left border in its priority color: D number,
   title, priority badge ("P1 · IMMEDIATE") and category badge; left column LOCATION, OBSERVATION, ASSESSED CAUSE,
   RECOMMENDATION and a small "Reference:" line; right column the featured photo with a "PHOTO NN" tag and its
   caption, then the quantities table (item, qty, unit). Cards never split across pages. Then **Site context &
   access**: context photos in a 3-column grid with bold location + caption.
8. **06 Prioritised scope of works**: table grouped by priority bands (ref, priority badge, category, trade, works
   required, quantity, indicative cost or "Incl. D-xx"), with a subtotal per priority and the explanatory footnote.
9. **07 Remediation options**: comparison table (rows × options) and the "Assessment" callout.
10. **08 Investment — recommended scope**: line items (item + description, qty, resolves, amount), large total
    investment, three payment-term cards, invoice-terms note, then **Optional upgrades & alternates** table.
11. **09 Warranty & credentials**: three warranty cards, a four-card credentials row, "What the warranty covers",
    "What it does not cover", "Documentation provided at completion" (two-column bullet list).
12. **10 Conclusion & next steps**: bold lead, body, "Recommendation" callout, next-step cards, re-inspection
    text, pricing note.
13. **Appendix A — Codes & standards cited**: only the references actually used, each with requirement summary,
    "applied to" (computed list of D refs or "Preliminary assessment") and publisher, plus the local-amendments
    footnote.
14. **Appendix B — Rating & priority methodology**: the factor table (factor, weight, score, weighted, basis),
    weighted total and final rating, priority definitions, category definitions, and the "On repeatability"
    callout.
15. **Appendix C — Photographic index** (photo no., finding or "Context", location, subject), followed by the
    **photographic plates**: 2 × 2 cards per page with a navy header ("PHOTO 01" and "D-01" or "Context"), the
    photo, the location in bold and the subject caption. Plates show every photo in the report.
16. **Appendix D — Terms, conditions & acceptance**: the terms sections, the "Acceptance" callout and two signature
    rows (client and contractor: signature, printed name & title, date).
17. **Back page**: cover photo with "GENERATED WITH SCOPEIFY", company name, report number and client, and the
    "SCOPEIFY / COMMERCIAL ROOF CONDITION INSPECTION REPORT" block.

**Photos:** real photos fill every slot the sample shows as a dashed "PHOTO SPACE" / "INSERT INSPECTION PHOTO" box
(rounded corners, `object-fit: cover`, the "PHOTO NN" tag overlaid top-left). Never print placeholder boxes: if a
defect has no photo, its text takes the full card width.

**Pagination:** use a paged-media approach that supports a per-page header with the current section name, page
X / Y footers and `break-inside: avoid` on cards and table rows, e.g. **Paged.js** running inside Chromium before
printing (or an equivalent you verify). The contents page's "report pages" number may come from a first render
pass.

**Fidelity check (required):** create a test fixture `lib/report/fixtures/lakeview.ts` that transcribes the
reference report's data (company, client, instruction, factors, assessment rows, all 14 defects, options, line
items, warranty, terms) and uses a few sample roof images in place of photos. Render it to PDF in a script
(`npm run render:fixture`) and compare it page by page with the reference. Layout, typography and colors should
be indistinguishable apart from real photos in place of placeholders and the corrected rating arithmetic.

### 5.5 Standards library
A curated, static list in `lib/standards.ts` seeded from the references in reference Appendix A (IBC 2021
§1503.4, §1504.5, §1507.12.1; IPC 2021 §1105.1, §1106, §1107; IECC 2021 Table C402.1.3; ASCE 7-22 Ch. 8 and
Ch. 30; ASTM C1153; ANSI/SPRI ES-1 and RP-4; NRCA Roofing Manual; FM Global DS 1-29; SDI RD1; OSHA
1910.28(b)(3), 1910.28(b)(13), 1910.29; NFPA 780; IMC 2021 §307.2), each with code, short title, requirement
summary (paraphrased, as in the reference) and publisher. Users pick from it and can add their own custom
references. Add a code comment and a README note: **these summaries are Scopeify-supplied content and must be
reviewed by a qualified roofing professional before launch.** The AI never adds references.

### 5.6 Client follow-up email
AI-drafted subject and body (section 6.1), editable, with **Copy** buttons and a **mailto:** link prefilled with
the client's email. Scopeify does not send email in this version.

### 5.7 Dashboard (`/dashboard`, extend the existing `Dashboard.tsx`)
Keep the current plan/status card and plan picker. Add: usage meter ("7 of 20 reports this month"), a "New
report" button, and a reports list (property, client, date, status Draft/Generated, actions Edit / Download PDF /
Duplicate / Delete with confirmation). If the company profile is incomplete, show a prompt to finish it first.

## 6. AI (Anthropic API, called from Convex actions)

Use the official `@anthropic-ai/sdk` in `"use node"` Convex actions. Read `ANTHROPIC_API_KEY` from Convex
environment variables. The AI is used for **text only**: no images are ever sent to it. Make the model
configurable through an env var with this default: `ANTHROPIC_WRITING_MODEL=claude-sonnet-5-5`. Use **tool use
with a JSON schema** (or the SDK's structured output support) so every response is validated JSON, and validate
it again on our side before saving. Handle failures gracefully: the user can always type the text themselves,
and AI errors never block saving or generating.

### 6.1 Report writing (on demand from Review, re-runnable per section)
Input: the structured report data only (client, property, instruction details, roof details, factor scores and
rating, assessment rows, defects with their D refs, priorities, categories and fields, options, line items,
totals, warranty). Output:
`{ instructionLead, executiveLead, summaryOfFindings[], assessmentNote, mapNote, optionsAssessment[],
conclusionLead, conclusionBody[], recommendationCallout, emailSubject, emailBody, gaps[] }`.
Instructions to the model: professional, plain US English for a property manager, in the measured, specific tone
of the reference report; use only the provided facts; quote numbers, D refs and costs exactly as given; never
add findings, causes, code references, quantities or prices; no superlatives or sales hype; never mention AI;
list anything that would normally be expected but is missing in `gaps`. Show `gaps` to the user on the Review step.

Add tests that mock the Anthropic client and assert the prompts contain only report text (no image content
blocks), that invalid JSON is rejected, and that failures leave the report editable.

## 7. PDF generation

- Rendering happens in a **Next.js route handler** on Vercel, `app/api/reports/[id]/pdf/route.ts` (Node runtime,
  `maxDuration = 60`), using `puppeteer-core` + `@sparticuz/chromium` as in the reference implementation, because
  Chromium cannot run inside Convex.
- Flow: Clerk `auth()` → get the user's Convex token (follow the current Clerk + Convex docs for server-side
  `fetchQuery`/`fetchMutation` with a token) → load the report render data through an ownership-checked Convex
  query → call a Convex mutation that **atomically checks and consumes the plan allowance** and sets
  `firstGeneratedAt` if unset → render HTML → print to PDF at 720 × 960 pt with backgrounds → upload the PDF to
  Convex storage → save `pdfStorageId` and `generatedAt` → return the PDF.
- The HTML renderer is a pure function `renderReportHtml(data)` in `lib/report/` used by both the live preview
  and the PDF, so they always match. Derived values (D numbering, photo numbering, priority/category counts,
  subtotals, totals, rating, "applied to" lists, contents) are computed in one tested module
  `lib/report/derive.ts`, never in templates. Images are passed as Convex storage URLs; only allow URLs from our own
  Convex deployment (escape everything, as the reference `safeUrl`/`esc` do).
- Downloads use `/api/reports/[id]/pdf?download=1` and serve the stored PDF when it is newer than the last edit;
  otherwise regenerate. A 30-defect, 60-photo report must render within the 60-second limit; resize images for
  print (around 1600 px) before rendering if needed.

## 8. Data model (Convex)

Keep the existing `subscriptions` table unchanged. Add, with indexes for every query pattern. Store money as
**integer cents** and percentages as integers.

- `companies`: `clerkUserId` (index), name, logoStorageId, phone, email, website, address fields, state,
  inBusinessSince, license {number, expiry}, insurance {summary, note}, certifications[] {name, number}, inspector
  {name, title, phone, email}, defaults {methodology, limitations[] {title, text}, disclosure, warranty {...},
  warrantyCovers, warrantyExcludes, completionDocs[], nextSteps[] {title, text}, reinspection, pricingNote,
  invoiceTerms, terms {useOfReport, pricingAndWorks, notIncluded, acceptance}, coverTagline},
  nextReportNumber, updatedAt.
- `priceItems`: `clerkUserId` (index), title, description, unit, unitPriceCents, archived.
- `reports`: `clerkUserId` (index), companyId, reportNumber (`SCO-YYYY-####`, per company), status (draft,
  generated), dateIssued, validDays, client {company, contactName, role, phone, email}, property {address, city,
  state, zip}, instruction {instructedBy {name, role, company}, instructionDate, instructionNote, inspectionDate,
  inspectionNote, rainfall, rainfallNote, areasSurveyed, areasNote, occupancy, occupancyNote, background,
  backgroundBullets[], agreedScope[], methodology, limitations[], disclosure}, inspector {...}, roof {system,
  areaSqft}, rating {factors[] {name, weightPct, score, basis}}, assessment[] {group, attribute, observed,
  requirement, referenceIds[], status, statusNote}, defects[] {id, title, priority, category, location,
  observation, cause, recommendation, referenceIds[], quantities[] {item, qty, unit}, photoIds[], trade,
  worksRequired, quantitySummary, indicativeCostCents, includedInDefectId, sortOrder}, customReferences[]
  {id, code, title, summary, publisher}, roofMap {imageStorageId, northArrow, note, markers[] {id, type, x, y,
  defectId, label}} (optional), options[] {id, letter, title, description, recommended, rows {scope, initialCost,
  tenYearTotal, expectedLife, warranty, findingsResolved, codeCompliance, insurancePosition, tenantDisruption,
  risk}, indicativeCostCents, serviceLife, warrantyPosition}, lineItems[] {id, title, description, quantity, unit,
  resolvesDefectIds[], amountCents}, paymentTerms {depositPct, depositNote, progressPct, progressNote, finalPct,
  finalNote}, upgrades[] {id, title, description, resolvesDefectIds[], amountCents}, warranty {...},
  credentialsShown {...}, conclusion {nextSteps[], reinspection, pricingNote}, terms {...}, ai {instructionLead,
  executiveLead, summaryOfFindings[], assessmentNote, mapNote, optionsAssessment[], conclusionLead,
  conclusionBody[], recommendationCallout, emailSubject, emailBody, gaps[], generatedAt}, coverPhotoId,
  pdfStorageId, firstGeneratedAt, generatedAt, updatedAt. Index `by_user_and_firstGeneratedAt` for the monthly
  usage count.
- `photos`: `clerkUserId`, `reportId` (index), storageId, location, subject, defectId (or null for Context),
  sortOrder.

Deleting a report deletes its photos and stored files. Duplicating a report copies everything except photos,
the PDF and generation timestamps.

## 9. Design of the app UI

The **app screens** (not the PDF) match the marketing page and the existing app pages: DM Sans / Manrope, navy
`#07131d` header, ink `#09172e`, blue `#75c7ff` / `#0c78c8` accents, white cards with 16 px radius on `#f7fafb`.
Reuse the classes in `app/globals.css` and extend that file; keep CSS plain. Mobile-first: wizard steps are
single-column on phones; photo grids are 2 columns on phones and 4 on desktop; the defect and assessment editors
use stacked cards on phones rather than wide tables. Accessible labels on every input, visible focus states, and
`prefers-reduced-motion` respected.

## 10. Environment variables to add

Convex: `ANTHROPIC_API_KEY`, `ANTHROPIC_WRITING_MODEL` (optional).
Vercel: nothing new unless the server-side Convex call needs it; document anything you add in
`.env.example` and `README.md`. Never commit secrets.

## 11. Milestones (build in this order; each ends with build + tests green + a short summary)

1. **Data & profile**: schema, company profile + logo upload + default texts with seeded starter wording,
   `/settings`, onboarding redirect from the dashboard when the profile is missing. Tests: ownership checks,
   profile CRUD.
2. **Report drafts**: create/list/edit/delete/duplicate reports, autosave, wizard steps 1–3 (including the rating
   calculation). `lib/report/derive.ts` with tests for rating, bands, D numbering, counts and money totals.
3. **Photos & defects**: client-side resize, upload with retry, reorder, cover photo, context photos, defects with
   linked photos, quantities and references; standards library (5.5). Tests: deleting a report removes photos and
   files; D refs follow priority order.
4. **Assessment & roof map**: assessment checklist with the prefilled rows, roof map markers, legend.
5. **Options, investment, warranty & terms**: steps 8–9. Tests: payment terms total 100, totals, "included in"
   lines carry no cost, subtotals per priority.
6. **Renderer & preview**: `renderReportHtml` for every page in 5.4, live preview on Review, completeness
   checklist, the Lakeview fixture and `npm run render:fixture`. Compare against the reference PDF page by page and
   fix differences before moving on. Tests: minimal report (required fields only) renders without empty sections;
   all user text is escaped.
7. **PDF & limits**: PDF route, allowance check-and-consume mutation, stored PDFs, download, usage meter.
   Tests: allowance (first generation counts, regeneration doesn't, monthly reset, no live subscription → blocked).
8. **AI**: report writing with structured output, per-section regenerate, edit UI, gaps list. Tests with a
   mocked Anthropic client.
9. **Email & polish**: email step with copy/mailto, dashboard list actions, empty states, error states, mobile
   pass. Update `README.md` setup steps.

## 12. Out of scope for now

Team seats or multiple estimators per company, custom report layouts per customer (offered as a custom plan
by hand), sending email from Scopeify, AI photo analysis of any kind, AI price estimation or material price
research, drawn vector roof maps (zones, hatching, slope arrows), e-signatures, CRM or job tracking, native mobile
apps, offline mode beyond autosave, and the public "sample report" request flow on the landing page.

## 13. Definition of done

A new user can: sign up → subscribe → complete their company profile → create a report on a phone with photos,
defects, an assessment checklist, a condition rating, a marked-up roof map, options and their own line items →
review and edit the AI-drafted narrative and email → generate a PDF that matches the reference report's layout
and counts once against their plan → download it and copy the email. A report with only the required fields also
produces a clean, shorter PDF. Another user can never see or touch that data. `npm run typecheck`, `npm test` and
`npm run build` pass, and the existing payment tests still pass unchanged.
