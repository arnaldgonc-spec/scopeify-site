import Stripe from 'stripe';

// Managed Payments requires the 2026-02-25.preview API version (or later) per the integration blueprint.
export const STRIPE_API_VERSION = '2026-02-25.preview';

let client;

export function getStripe() {
  if (!client) {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) {
      throw new Error('STRIPE_SECRET_KEY is not set');
    }
    client = new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION });
  }
  return client;
}
