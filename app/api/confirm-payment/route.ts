import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { runNeonQuery } from '@/app/lib/db/neon';
import { markCommissionReadyByReferral } from '@/app/lib/db/contactRepository';
import { serverLogger } from '@/app/lib/logger';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-02-24.acacia',
});

let paymentsTableReady = false;

async function ensurePaymentsTable() {
  if (paymentsTableReady) return;

  await runNeonQuery('CREATE EXTENSION IF NOT EXISTS pgcrypto');
  await runNeonQuery(`
    CREATE TABLE IF NOT EXISTS payments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      stripe_session_id TEXT UNIQUE,
      stripe_payment_intent_id TEXT UNIQUE,
      amount_total INTEGER,
      currency TEXT,
      customer_email TEXT,
      product_name TEXT,
      payment_status TEXT,
      referral_code TEXT,
      referral_partner_id UUID,
      pax INTEGER,
      training_table TEXT,
      training_id UUID,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await runNeonQuery(`
    ALTER TABLE payments
      ADD COLUMN IF NOT EXISTS stripe_payment_intent_id TEXT,
      ADD COLUMN IF NOT EXISTS referral_code TEXT,
      ADD COLUMN IF NOT EXISTS referral_partner_id UUID,
      ADD COLUMN IF NOT EXISTS pax INTEGER,
      ADD COLUMN IF NOT EXISTS training_table TEXT,
      ADD COLUMN IF NOT EXISTS training_id UUID
  `);
  await runNeonQuery(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_payment_intent
      ON payments (stripe_payment_intent_id)
      WHERE stripe_payment_intent_id IS NOT NULL
  `);

  paymentsTableReady = true;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const paymentIntentId = searchParams.get('payment_intent');

  if (!paymentIntentId) {
    return NextResponse.json({ error: 'payment_intent is required' }, { status: 400 });
  }

  try {
    const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
    const metadata = intent.metadata || {};

    if (intent.status === 'succeeded') {
      try {
        await ensurePaymentsTable();
        await runNeonQuery(
          `
          INSERT INTO payments (
            stripe_session_id,
            stripe_payment_intent_id,
            amount_total,
            currency,
            customer_email,
            product_name,
            payment_status,
            referral_code,
            referral_partner_id,
            pax,
            training_table,
            training_id
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          ON CONFLICT (stripe_payment_intent_id) DO NOTHING
          `,
          [
            `pi:${intent.id}`,
            intent.id,
            intent.amount,
            intent.currency,
            metadata.customer_email || intent.receipt_email || null,
            metadata.title || 'Training payment',
            intent.status,
            metadata.referral_code || null,
            metadata.referral_partner_id || null,
            metadata.pax ? Number(metadata.pax) : 1,
            metadata.training_table || null,
            metadata.training_id || null,
          ]
        );

        if (metadata.referral_code) {
          await markCommissionReadyByReferral({
            referralCode: metadata.referral_code,
            email: metadata.customer_email || intent.receipt_email || null,
            trainingId: metadata.training_id || null,
          });
        }
      } catch (dbError) {
        serverLogger.error('Error saving payment intent to Neon:', dbError);
      }
    }

    return NextResponse.json({
      id: intent.id,
      status: intent.status,
      amount_total: intent.amount,
      currency: intent.currency,
      customer_email: metadata.customer_email || intent.receipt_email || null,
      product_name: metadata.title || null,
      metadata,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to confirm payment';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
