import { NextResponse } from 'next/server';
import { getCurlecPublicKey, isCurlecConfigured } from '@/app/lib/payments/curlec';
import { isStripeConfigured } from '@/app/lib/payments/stripeClient';

export async function GET() {
  const curlecAvailable = isCurlecConfigured();
  return NextResponse.json({
    curlecAvailable,
    stripeAvailable: isStripeConfigured() || Boolean(process.env.STRIPE_SECRET_KEY),
    curlecKeyId: curlecAvailable ? getCurlecPublicKey() : null,
    defaultMethod: curlecAvailable ? 'curlec' : 'stripe',
  });
}
