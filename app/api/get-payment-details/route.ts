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

  paymentsTableReady = true;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get('session_id');

  if (!sessionId) {
    return NextResponse.json({ error: 'Session ID is required' }, { status: 400 });
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['line_items.data.price.product'],
    });

    if (session.payment_status === 'paid') {
      const lineItem = session.line_items?.data[0];
      const productName = (lineItem?.price?.product as Stripe.Product)?.name || 'Unknown Product';
      const referralCode = session.metadata?.referral_code || null;

      try {
        await ensurePaymentsTable();
        await runNeonQuery(
          `
          INSERT INTO payments (
            stripe_session_id,
            amount_total,
            currency,
            customer_email,
            product_name,
            payment_status,
            referral_code,
            training_table,
            training_id
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          ON CONFLICT (stripe_session_id) DO NOTHING
          `,
          [
            session.id,
            session.amount_total,
            session.currency,
            session.customer_details?.email ?? null,
            productName,
            session.payment_status,
            referralCode,
            session.metadata?.serviceType || null,
            session.metadata?.serviceId || null,
          ]
        );

        if (referralCode) {
          await markCommissionReadyByReferral({
            referralCode,
            email: session.customer_details?.email ?? null,
            trainingId: session.metadata?.serviceId || null,
          });
        }
      } catch (dbError) {
        serverLogger.error('Error saving payment to Neon:', dbError);
      }
    }

    return NextResponse.json(session);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch payment details';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
