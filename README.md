# scopeify-site

Marketing site for Scopeify (static `index.html`) plus Stripe Managed Payments checkout, deployed on Vercel.

## How payments work

1. A pricing card's **Get started** button posts `{ plan, period }` to `/api/create-checkout-session`.
2. That creates a subscription Checkout Session with `managed_payments[enabled]=true` and redirects to Stripe.
   Stripe acts as merchant of record: it calculates and remits sales tax/VAT, handles fraud and transaction support.
3. After payment the customer lands on `/success`, which tells them to create their account with the same email.
4. Stripe sends `checkout.session.completed` to `/api/stripe-webhook`, which saves the customer ID,
   subscription ID, plan and status to the Supabase table `stripe_subscriptions`.
   `customer.subscription.updated` / `.deleted` keep the status current (cancellations, plan changes).

## Setup

1. **Turn on Managed Payments** in the Stripe Dashboard: Settings → Managed Payments (your account goes through an eligibility review).
2. **Create the products and prices** (Starter/Crew/Volume, monthly + yearly, SaaS business-use tax code):
   ```bash
   npm install
   STRIPE_SECRET_KEY=sk_test_... npm run create-products
   ```
   Safe to re-run; existing prices are matched by lookup key (e.g. `scopeify_crew_yearly`).
3. **Create the Supabase table**: run `supabase/stripe_subscriptions.sql` in the Supabase SQL editor.
4. **Add a webhook endpoint** in Stripe (Developers → Webhooks) pointing to
   `https://<your-domain>/api/stripe-webhook`, listening for
   `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`.
5. **Set environment variables** in Vercel (Project → Settings → Environment Variables) — see `.env.example`.
   Redeploy after adding them.

## Testing

Click a plan on the deployed site, then pay with card `4242 4242 4242 4242`, any future expiry and any CVC.
Try different billing addresses to see how tax changes by location. To test webhooks locally:

```bash
stripe listen --forward-to localhost:3000/api/stripe-webhook
stripe trigger checkout.session.completed
```

(Run the site locally with `npx vercel dev`.)
