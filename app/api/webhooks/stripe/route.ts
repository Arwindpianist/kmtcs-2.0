import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { getStripeClient } from '@/app/lib/payments/stripeClient';
import { recordVerifiedPayment } from '@/app/lib/payments/record';
import { serverLogger } from '@/app/lib/logger';

export const runtime = 'nodejs';

async function recordIntent(intent: Stripe.PaymentIntent) {
  if (intent.status !== 'succeeded') return;
  const metadata = intent.metadata || {};
  await recordVerifiedPayment({
    quoteId: metadata.quote_id || null,
    provider: 'stripe',
    stripeSessionId: `pi:${intent.id}`,
    stripePaymentIntentId: intent.id,
    amountSen: intent.amount,
    currency: intent.currency,
    customerEmail: metadata.customer_email || intent.receipt_email || null,
    productName: metadata.title || 'Training payment',
    paymentStatus: intent.status,
    referralCode: metadata.referral_code || null,
    referralPartnerId: metadata.referral_partner_id || null,
    pax: metadata.pax ? Number(metadata.pax) : null,
    trainingTable: metadata.training_table || null,
    trainingId: metadata.training_id || null,
    consultingServiceId: metadata.consulting_service_id || null,
    paymentLinkId: metadata.payment_link_id || null,
    localityMode: metadata.locality_mode || null,
  });
}

async function recordSession(session: Stripe.Checkout.Session) {
  if (session.payment_status !== 'paid') return;
  const consulting = session.metadata?.serviceType === 'consulting';
  await recordVerifiedPayment({
    quoteId: session.metadata?.quote_id || null,
    provider: 'stripe',
    stripeSessionId: session.id,
    stripePaymentIntentId:
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id || null,
    amountSen: session.amount_total || 0,
    currency: session.currency || 'myr',
    customerEmail: session.customer_details?.email ?? null,
    productName: session.metadata?.title || 'Payment',
    paymentStatus: session.payment_status,
    referralCode: session.metadata?.referral_code || null,
    trainingTable: consulting ? null : session.metadata?.training_table || session.metadata?.serviceType || null,
    trainingId: consulting ? null : session.metadata?.training_id || session.metadata?.serviceId || null,
    consultingServiceId: consulting
      ? session.metadata?.consulting_service_id || session.metadata?.serviceId || null
      : session.metadata?.consulting_service_id || null,
    paymentLinkId: session.metadata?.payment_link_id || null,
    localityMode: session.metadata?.locality_mode || null,
    pax: session.metadata?.pax ? Number(session.metadata.pax) : null,
  });
}

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: 'Stripe webhook is not configured' }, { status: 503 });
  }

  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ error: 'Missing Stripe signature' }, { status: 400 });
  }

  const rawBody = await request.text();

  try {
    const stripe = getStripeClient();
    const event = stripe.webhooks.constructEvent(rawBody, signature, secret);

    if (event.type === 'payment_intent.succeeded') {
      await recordIntent(event.data.object as Stripe.PaymentIntent);
    } else if (event.type === 'checkout.session.completed') {
      await recordSession(event.data.object as Stripe.Checkout.Session);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    serverLogger.error('Stripe webhook error:', error);
    const message = error instanceof Error ? error.message : 'Invalid Stripe webhook';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
