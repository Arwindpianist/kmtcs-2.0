import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getReferralPartnerByCode } from '@/app/lib/db/referralRepository';
import { runNeonQuery } from '@/app/lib/db/neon';
import { resolveLocalityMode } from '@/app/lib/trainingPresentation';
import { serverLogger } from '@/app/lib/logger';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-02-24.acacia',
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const trainingTable = String(body.training_table || '').trim();
    const trainingId = String(body.training_id || '').trim();
    const referralCode =
      typeof body.referral_code === 'string' && body.referral_code.trim()
        ? body.referral_code.trim().toUpperCase()
        : null;
    const mode = resolveLocalityMode(body.mode);
    const paxRaw = Number.parseInt(String(body.pax ?? '1'), 10);
    const pax = Number.isFinite(paxRaw) && paxRaw > 0 ? Math.min(paxRaw, 250) : 1;
    const customerEmail =
      typeof body.customer_email === 'string' ? body.customer_email.trim().toLowerCase() : '';
    const customerName = typeof body.customer_name === 'string' ? body.customer_name.trim() : '';

    if (!trainingTable || !trainingId) {
      return NextResponse.json({ error: 'training_table and training_id are required' }, { status: 400 });
    }

    if (mode !== 'international') {
      return NextResponse.json(
        { error: 'Pay Now is only available for international referral pricing' },
        { status: 400 }
      );
    }

    if (!referralCode) {
      return NextResponse.json({ error: 'Referral code is required for international payment' }, { status: 400 });
    }

    const partner = await getReferralPartnerByCode(referralCode);
    if (!partner || partner.status !== 'approved' || !partner.enable_international_links) {
      return NextResponse.json({ error: 'International referral partner not available' }, { status: 400 });
    }

    if (partner.intl_price == null || !Number.isFinite(Number(partner.intl_price)) || Number(partner.intl_price) <= 0) {
      return NextResponse.json({ error: 'Partner price is not configured' }, { status: 400 });
    }

    const table =
      trainingTable === 'non_technical_trainings' ? 'non_technical_trainings' : 'technical_trainings';
    const trainingResult = await runNeonQuery<{ id: string; title: string }>(
      `SELECT id, title FROM ${table} WHERE id = $1 LIMIT 1`,
      [trainingId]
    );
    const training = trainingResult.rows[0];
    if (!training) {
      return NextResponse.json({ error: 'Training not found' }, { status: 404 });
    }

    const unitAmount = Number(partner.intl_price);
    const totalAmount = unitAmount * pax;
    const currency = partner.intl_currency;

    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(totalAmount * 100),
      currency,
      automatic_payment_methods: { enabled: true },
      receipt_email: customerEmail || undefined,
      metadata: {
        training_table: table,
        training_id: trainingId,
        title: training.title,
        referral_code: referralCode,
        referral_partner_id: partner.id,
        locality_mode: 'international',
        currency,
        pax: String(pax),
        unit_amount: String(unitAmount),
        customer_name: customerName,
        customer_email: customerEmail,
        duration_days: String(partner.intl_duration_days),
        // NOTE: Stripe webhook (payment_intent.succeeded) can be wired later via STRIPE_WEBHOOK_SECRET
      },
    });

    return NextResponse.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      amount: totalAmount,
      currency,
      pax,
      unitAmount,
      title: training.title,
      durationDays: partner.intl_duration_days,
    });
  } catch (err: unknown) {
    serverLogger.error('Create payment intent error:', err);
    const message = err instanceof Error ? err.message : 'Failed to create payment intent';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
