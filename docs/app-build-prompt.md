# Build prompt: the Scopeify app

Paste everything below the line into a coding agent (Claude Code, Cursor, etc.) running inside the
`scopeify-site` repository, on the `auth-payments` branch (or `main` once that branch is merged).

---

You are building the core product of **Scopeify**, a B2B SaaS for **US commercial roofing contractors**.
A contractor finishes a roof inspection, uploads their photos and field notes, enters their own scope and
prices, and Scopeify turns it into a **branded, client-ready inspection report PDF** plus a **drafted
follow-up email** for the property manager, in about 20 minutes instead of 2 to 6 hours of manual write-up.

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
| Plans | `lib/plans.ts` | Starter / Crew / Volume = **10 / 20 / 30 reports per month**, $65 / $80 / $90 monthly or $699 / $899 / $999 yearly. `PLANS[plan].reports` is the monthly report allowance. |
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
  helpers (`esc`, `safeUrl`, `cssSafe`). Port the renderer and its escaping discipline; restyle it to this spec.
- `app/api/quick-estimate/generate-pdf/route.ts`: a working Puppeteer + `@sparticuz/chromium` PDF pipeline on
  Vercel (`runtime = "nodejs"`, `maxDuration = 60`, local Chrome fallback for development).
- `components/ProposalForm/steps/*`: the multi-step form flow and the option lists (manufacturers, warranty
  terms, membrane types). Rebuild the UI to this spec, but keep the option lists.

**Do not port** `lib/estimator.ts`, `lib/pricing.ts` or the material-price research: Scopeify no longer
estimates prices. The contractor enters their own.

## 3. Non-negotiable product rules

1. **The AI never invents facts.** Findings, measurements, quantities, prices, warranty terms and credentials
   come only from what the user entered or confirmed. The AI may *organize and phrase* that material and
   *suggest* photo captions or observations, which the user must accept or edit. Anything missing is shown to the
   user as a gap, never filled with a guess.
2. **The user reviews everything before it leaves.** Every AI-written text is editable before the PDF is generated.
   The PDF and email carry no "AI-generated" filler and no placeholder text.
3. **Prices are the contractor's own**, entered as line items or picked from their saved price list.
4. **Works on a phone on a roof.** Mobile-first layouts, large tap targets, autosave, and resilient photo uploads.
5. **Lean.** No new services beyond those listed here. Prefer Convex for data, files and background work.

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

### 5.1 Company profile (first-run onboarding, editable later at `/settings`)
Company name, logo (upload), primary brand color (default navy `#09172e`), phone, email, website, address,
state, license number(s), insurance carrier and policy summary (free text), certifications (list, e.g. "GAF
Master Elite", "Carlisle Authorized"), estimator signature block (name, title, phone, email), and default report
terms text. Require only company name and estimator name to continue. Everything else is optional and its
section is simply omitted from reports when empty.

### 5.2 Saved price list (`/settings/prices`)
Reusable line items: title, description, unit (sq ft, square, LF, each, lump sum), unit price. Used to fill
scope lines quickly. Optional. Users can also type one-off line items.

### 5.3 New report wizard (`/reports/new` → `/reports/[id]/edit`)
A report is created as a **draft** immediately and **autosaves** on every change (debounced), so a dropped
connection loses nothing. Steps, with a visible step bar, back/next, and free navigation between completed steps:

1. **Client & property**: client company, contact name, contact email, property name, address, city, state,
   ZIP, property type (warehouse, retail, office, industrial, multifamily, other), inspection date, inspector.
2. **Roof details**: existing roof system (TPO, EPDM, PVC, Mod-Bit, BUR, metal, other), approx. area (sq ft),
   roof age, number of sections, slope, deck type, drains, scuppers, penetrations/HVAC count, parapet LF, access
   notes. All optional except area and existing system.
3. **Photos**: upload many at once from camera or gallery. **Resize in the browser before upload** (longest edge
   1600 px, JPEG quality around 0.8, keep EXIF orientation), then upload to Convex storage with progress and
   per-photo retry. For each photo: caption, location/area label, severity (none, low, moderate, severe), and
   "include in report". After upload, run AI photo analysis (section 6.1) in the background and show its
   *suggested* caption and observation, which the user accepts with one tap or edits. Drag to reorder. One photo
   can be chosen as the cover photo.
4. **Findings**: a list of findings, each with title, area/location, severity, description (field notes), linked
   photos, and recommended action. Offer "Draft from my photos" to turn accepted photo observations into
   suggested findings, which the user reviews before they are added.
5. **Annotated roof plan**: upload a roof image (satellite screenshot, drawing or photo), then tap to drop
   numbered pins. Each pin links to a finding, and pins are stored as **percentage coordinates** (x, y in 0–100) so
   they render identically in the browser and the PDF. Optional step; the PDF section is omitted when empty.
6. **Scope & investment**: recommendation type (repair, restoration/coating, recover, full tear-off &
   replacement, maintenance), proposed system and specs (membrane, thickness, attachment, insulation R-value),
   line items (title, description, quantity, unit, unit price, computed line total; pull from the saved price list
   or type freely), optional alternate options, exclusions, estimated duration, payment terms (deposit /
   progress / final %, must total 100), and proposal validity in days. Totals are computed, never typed.
7. **Warranty & credentials**: manufacturer warranty (manufacturer, years, type, e.g. "15-year NDL"),
   workmanship warranty years, and toggles for which company credentials (license, insurance, certifications) to
   show.
8. **Review & generate**: shows a completeness checklist (missing required fields block generation, missing
   optional ones are listed as warnings), the AI-written texts from section 6.2 in editable fields, and a live HTML
   preview of the report. "Generate PDF" checks the plan allowance, then renders and stores the PDF.

### 5.4 The report (HTML template → PDF)
US Letter, print-quality, branded with the company logo and brand color. Sections in this order, each omitted
when it has no content:

1. **Cover**: cover photo with dark overlay, company logo, "Commercial Roof Inspection Report", property name and
   address, client, inspection date, report number (`SC-YYYY-####`, per company), estimator.
2. **Executive summary**: overall roof condition (Good / Fair / Poor / Critical, color-coded, **chosen by the
   user**, with the AI only suggesting), key roof facts (area, existing system, drainage counts), AI-drafted
   summary paragraph, primary recommendation, and project investment total.
3. **Annotated roof plan**: roof image with numbered pins plus a legend mapping pin numbers to findings.
4. **Findings & photos**: each finding with severity badge, location, description, recommended action and its
   photos (2 per row, captions under each).
5. **Scope & investment**: recommendation, system specs, line-item table, alternates, exclusions, total, payment
   terms, validity date.
6. **Warranty & credentials**: warranties, license, insurance, certifications.
7. **Terms & acceptance**: company terms text, signature lines for client and contractor, date.

Footer on every interior page: company name, report number, page X of Y. Fonts: DM Sans for body and Manrope
for headings (embed them, don't rely on a network fetch during rendering). Photos must not break across pages.

### 5.5 Client follow-up email
AI-drafted subject and body (section 6.2), editable, with **Copy** buttons and a **mailto:** link prefilled with
the client's email. Scopeify does not send email in this version.

### 5.6 Dashboard (`/dashboard`, extend the existing `Dashboard.tsx`)
Keep the current plan/status card and plan picker. Add: usage meter ("7 of 20 reports this month"), a "New
report" button, and a reports list (property, client, date, status Draft/Generated, actions Edit / Download PDF /
Duplicate / Delete with confirmation). If the company profile is incomplete, show a prompt to finish it first.

## 6. AI (Anthropic API, called from Convex actions)

Use the official `@anthropic-ai/sdk` in `"use node"` Convex actions. Read `ANTHROPIC_API_KEY` from Convex
environment variables. Make models configurable through env vars with these defaults:
`ANTHROPIC_VISION_MODEL=claude-haiku-5-5` (photo analysis, cheap and fast) and
`ANTHROPIC_WRITING_MODEL=claude-sonnet-5-5` (report text). Use **tool use with a JSON schema** (or the SDK's
structured output support) so every response is validated JSON, and validate it again on our side before
saving. Handle failures gracefully: the user can always type the text themselves, and AI errors never block
saving or generating.

### 6.1 Photo analysis (per photo, background)
Input: the image (read from Convex storage and sent as base64), plus roof system and area label if known.
Output: `{ isRoofPhoto, suggestedCaption, observation, suggestedSeverity, issueTags[] }`, with issue tags from a
fixed list (ponding, membrane damage, seam failure, flashing, drain/scupper, penetration, blistering, punctures,
coating wear, debris, rooftop equipment, other). Instruction: describe only what is visible; if unsure, say so in
plain words; never estimate measurements or costs. Store the result on the photo with an `analysisStatus`
(pending, done, failed, skipped).

### 6.2 Report writing (on demand from Review, re-runnable)
Input: the structured report data only (client, property, roof details, user-confirmed findings, scope, line
items, totals, warranty). Output: `{ executiveSummary, recommendationSummary, suggestedOverallCondition,
emailSubject, emailBody, gaps[] }`. Instructions to the model: professional, plain US English for a property
manager; use only the provided facts; quote numbers exactly as given; no superlatives or sales hype; never
mention AI; list anything that would normally be expected but is missing in `gaps`. Show `gaps` to the user on
the Review step.

Add tests that mock the Anthropic client and assert the prompts contain only report data, that invalid JSON is
rejected, and that failures leave the report editable.

## 7. PDF generation

- Rendering happens in a **Next.js route handler** on Vercel, `app/api/reports/[id]/pdf/route.ts` (Node runtime,
  `maxDuration = 60`), using `puppeteer-core` + `@sparticuz/chromium` as in the reference implementation, because
  Chromium cannot run inside Convex.
- Flow: Clerk `auth()` → get the user's Convex token (follow the current Clerk + Convex docs for server-side
  `fetchQuery`/`fetchMutation` with a token) → load the report render data through an ownership-checked Convex
  query → call a Convex mutation that **atomically checks and consumes the plan allowance** and sets
  `firstGeneratedAt` if unset → render HTML with the ported renderer → print to PDF → upload the PDF to Convex
  storage → save `pdfStorageId` and `generatedAt` → return the PDF.
- The HTML renderer is a pure function `renderReportHtml(data)` in `lib/report/` used by both the live preview
  and the PDF, so they always match. Images are passed as Convex storage URLs; only allow URLs from our own
  Convex deployment (escape everything, as the reference `safeUrl`/`esc` do).
- Downloads use `/api/reports/[id]/pdf?download=1` and serve the stored PDF when it is newer than the last edit;
  otherwise regenerate.

## 8. Data model (Convex)

Keep the existing `subscriptions` table unchanged. Add, with indexes for every query pattern:

- `companies`: `clerkUserId` (index), name, logoStorageId, brandColor, phone, email, website, address fields,
  state, licenseNumbers[], insurance, certifications[], signature {name, title, phone, email}, defaultTerms,
  nextReportNumber, updatedAt.
- `priceItems`: `clerkUserId` (index), title, description, unit, unitPrice (cents), archived.
- `reports`: `clerkUserId` (index), companyId, reportNumber, status (draft, generated), client {...},
  property {...}, inspectionDate, inspector, roof {...}, findings[] {id, title, location, severity, description,
  recommendedAction, photoIds[]}, roofPlan {imageStorageId, pins[] {id, x, y, findingId}} (optional),
  scope {recommendationType, system {...}, lineItems[] {id, title, description, quantity, unit, unitPriceCents},
  alternates[], exclusions, duration, paymentTerms {depositPct, progressPct, finalPct}, validDays}, warranty {...},
  credentialsShown {...}, overallCondition, ai {executiveSummary, recommendationSummary, emailSubject, emailBody,
  gaps[], generatedAt}, coverPhotoId, pdfStorageId, firstGeneratedAt, generatedAt, updatedAt.
  Index `by_user_and_firstGeneratedAt` for the monthly usage count.
- `photos`: `clerkUserId`, `reportId` (index), storageId, caption, location, severity, includeInReport,
  sortOrder, analysis {...}, analysisStatus.

Store money as **integer cents**. Compute totals in one shared helper used by the UI, the renderer and tests.
Deleting a report deletes its photos and stored files.

## 9. Design

Match the marketing page and the existing app pages: DM Sans / Manrope, navy `#07131d` header, ink `#09172e`,
blue `#75c7ff` / `#0c78c8` accents, white cards with 16 px radius on `#f7fafb`. Reuse the classes in
`app/globals.css` and extend that file; keep CSS plain. Mobile-first: wizard steps are single-column on phones,
and photo grids are 2 columns on phones and 4 on desktop. Accessible labels on every input, visible focus
states, and `prefers-reduced-motion` respected.

## 10. Environment variables to add

Convex: `ANTHROPIC_API_KEY`, `ANTHROPIC_VISION_MODEL` (optional), `ANTHROPIC_WRITING_MODEL` (optional).
Vercel: nothing new unless the server-side Convex call needs it; document anything you add in
`.env.example` and `README.md`. Never commit secrets.

## 11. Milestones (build in this order; each ends with build + tests green + a short summary)

1. **Data & profile**: schema, company profile + logo upload, `/settings`, onboarding redirect from the
   dashboard when the profile is missing. Tests: ownership checks, profile CRUD.
2. **Report drafts**: create/list/edit/delete/duplicate reports, autosave, wizard steps 1, 2, 6 and 7 (no
   photos yet), money helpers. Tests: totals, payment terms must sum to 100, ownership.
3. **Photos & findings**: client-side resize, upload with retry, reorder, cover photo, findings with linked
   photos, step 3 and 4 UI. Tests: deleting a report removes photos and files.
4. **Roof plan**: image upload, pin placement with percentage coordinates, pin ↔ finding links, legend.
5. **Report renderer & preview**: `renderReportHtml`, all sections, live preview on Review, completeness
   checklist. Tests: rendering with minimal and full data, escaping of user text, omitted empty sections.
6. **PDF & limits**: PDF route, allowance check-and-consume mutation, stored PDFs, download, usage meter.
   Tests: allowance (first generation counts, regeneration doesn't, monthly reset, no live subscription → blocked).
7. **AI**: photo analysis and report writing with structured output, accept/edit UI, gaps list. Tests with a
   mocked Anthropic client.
8. **Email & polish**: email step with copy/mailto, dashboard list actions, empty states, error states, mobile
   pass. Update `README.md` setup steps.

## 12. Out of scope for now

Team seats or multiple estimators per company, custom report layouts per customer (offered as a custom plan
by hand), sending email from Scopeify, AI price estimation or material price research, CRM or job tracking,
native mobile apps, offline mode beyond autosave, e-signatures, and the public "sample report" request flow on
the landing page.

## 13. Definition of done

A new user can: sign up → subscribe → complete their company profile → create a report on a phone with photos,
findings, a pinned roof plan, their own line items and warranty → review and edit the AI-drafted summary and email
→ generate a branded PDF that counts once against their plan → download it and copy the email. Another user can
never see or touch that data. `npm run typecheck`, `npm test` and `npm run build` pass, and the existing payment
tests still pass unchanged.
