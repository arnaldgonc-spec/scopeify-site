-- Run once in the Supabase SQL editor (same project the Scopeify app uses).
-- Written to by /api/stripe-webhook with the service role key.
-- The app links a subscription to a user by matching email at sign-up.

create table if not exists public.stripe_subscriptions (
  id uuid primary key default gen_random_uuid(),
  stripe_subscription_id text not null unique,
  stripe_customer_id text not null,
  stripe_checkout_session_id text,
  email text,
  plan text,
  billing_period text,
  status text,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists stripe_subscriptions_email_idx on public.stripe_subscriptions (email);
create index if not exists stripe_subscriptions_customer_idx on public.stripe_subscriptions (stripe_customer_id);

-- No public policies: only the service role (server-side) can read or write this table.
alter table public.stripe_subscriptions enable row level security;
