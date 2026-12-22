import Stripe from 'stripe';

export function getStripeClient() {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) {
    throw new Error('Missing Stripe configuration');
  }
  return new Stripe(secret, {
    apiVersion: '2025-02-24.acacia',
  });
}

export function isStripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);
}
