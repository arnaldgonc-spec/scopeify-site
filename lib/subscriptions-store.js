// Persists Stripe subscription identifiers to Supabase (table: public.stripe_subscriptions).
// Uses the PostgREST API directly with the service role key, so no extra dependency is needed.
// The Scopeify app links a row to a user by email at sign-up.

const TABLE = 'stripe_subscriptions';

function supabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
  }
  return { url: url.replace(/\/$/, ''), serviceRoleKey };
}

// Insert or update the row for a subscription. Only the fields passed in are written,
// so events arriving out of order never blank out data saved by an earlier event.
export async function saveSubscription(record) {
  const { url, serviceRoleKey } = supabaseConfig();
  const row = Object.fromEntries(
    Object.entries({ ...record, updated_at: new Date().toISOString() }).filter(([, v]) => v !== undefined),
  );

  const response = await fetch(`${url}/rest/v1/${TABLE}?on_conflict=stripe_subscription_id`, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(row),
  });

  if (!response.ok) {
    throw new Error(`Supabase upsert failed (${response.status}): ${await response.text()}`);
  }
}
