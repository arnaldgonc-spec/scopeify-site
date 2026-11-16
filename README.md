# scopeify-site

www.tryscopeify.com: the marketing page plus sign-up/sign-in (Clerk), subscription checkout
(Stripe Managed Payments) and a dashboard showing the customer's plan (stored in Convex).

## How it fits together

| Path | What it is |
|---|---|
| `/` | The marketing page (`public/index.html`), served as-is |
| `/sign-up`, `/sign-in` | Clerk sign-up and sign-in |
| `/checkout?plan=crew&period=yearly` | Pricing cards link here. Signed-out visitors sign up first, then go straight to Stripe |
| `/dashboard` | Shows the customer's plan, or plan options if they haven't paid. Sends new users to `/settings` first |
| `/settings` | Company profile, logo and default report texts (`convex/companies.ts`; starter wording in `lib/starterDefaults.ts`) |

1. A customer picks a plan → signs up with Clerk → `/checkout` calls the Convex action
   `billing:createCheckoutSession`, which creates a Stripe Checkout Session with
   `managed_payments[enabled]=true`, tagged with their Clerk user ID.
2. Stripe handles payment, tax, fraud and receipts, then returns them to `/dashboard`.
3. Stripe sends `checkout.session.completed` (and later subscription updates/cancellations) to
   `https://<deployment>.convex.site/stripe/webhook`. Convex verifies the signature and saves the
   subscription in the `subscriptions` table under that Clerk user ID.
4. The dashboard reads it with `subscriptions:mine` and updates live when the webhook lands.

## One-time setup

**Clerk** (clerk.com)
1. Create an application. Copy the publishable and secret keys (API keys page).
2. Integrations → Convex → activate. Copy the **Frontend API URL** it shows.

**Convex** (convex.dev)
1. Create a project. In Settings → Environment Variables (production) add:
   `CLERK_FRONTEND_API_URL`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (step below), `SITE_URL=https://www.tryscopeify.com`.
2. Settings → Deploy keys → generate a **production deploy key**.

**Vercel** (scopeify-site → Settings → Environment Variables)
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CONVEX_DEPLOY_KEY`.
  The build runs `npx convex deploy`, which pushes the Convex functions and sets `NEXT_PUBLIC_CONVEX_URL`.

**Stripe**
1. Settings → Managed Payments → turn it on (Stripe reviews your account).
2. Developers → Webhooks → add endpoint `https://<your-deployment>.convex.site/stripe/webhook`
   (Convex dashboard shows the `.convex.site` URL) with events `checkout.session.completed`,
   `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`.
   Put its signing secret in Convex as `STRIPE_WEBHOOK_SECRET`.
3. After the first deploy, create the plans: Convex dashboard → Functions →
   `billing:createStripeProducts` → Run. Safe to run again.

Use Stripe and Clerk **test** keys first; pay with card `4242 4242 4242 4242`.

## Development

```bash
npm install
npx convex dev        # links a Convex project, keeps functions in sync
npm run dev           # in another terminal
npm test              # Convex function tests (Stripe calls faked)
npm run typecheck
npm run render:fixture   # renders the Lakeview sample to out/lakeview.pdf to compare with docs/reference/inspection-report-reference-new-logo.pdf
```

**Report PDFs** are rendered by `app/api/reports/[id]/pdf` (Next.js route, Node runtime) with
`renderReportHtml` (`lib/report/render.ts`) + Paged.js inside Chromium: `@sparticuz/chromium` on Vercel,
your local Chrome in development (set `CHROME_PATH` if it isn't in the default location). The Review step's
live preview (`/api/reports/[id]/preview`) is the same HTML. Generating needs a live plan; to test locally
without Stripe, add a row to the dev deployment's `subscriptions` table with your Clerk user ID,
`status: "active"` and `plan: "crew"`, or list yourself in the Convex env var `UNLIMITED_USERS`
(comma-separated Clerk user IDs or verified emails), which skips the paywall and the monthly limit.

The report wizard has ten steps (client, instruction, roof & rating, assessment, defects, photos, roof map, options &
investment, warranty/conclusion/terms, review). Photos are resized in the browser (2000 px, JPEG) and stored in Convex
(`convex/photos.ts`); the roof map image is stored the same way. Page builders live in `lib/report/pages/`, derived
numbers (D refs, subtotals, citations) in `lib/report/derive.ts`. **The code summaries in `lib/standards.ts` are
Scopeify-supplied paraphrases and must be reviewed by a qualified roofing professional before launch.**
