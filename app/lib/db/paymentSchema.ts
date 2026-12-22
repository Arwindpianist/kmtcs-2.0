import { runNeonQuery } from '@/app/lib/db/neon';
import { ensurePaymentLinkSchema } from '@/app/lib/db/paymentLinkRepository';

let paymentSchemaReady = false;

export async function ensurePaymentSchema() {
  if (paymentSchemaReady) return;

  await runNeonQuery('CREATE EXTENSION IF NOT EXISTS pgcrypto');
  await ensurePaymentLinkSchema();

  await runNeonQuery(`
    CREATE TABLE IF NOT EXISTS payments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      stripe_session_id TEXT,
      stripe_payment_intent_id TEXT,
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
      ADD COLUMN IF NOT EXISTS training_id UUID,
      ADD COLUMN IF NOT EXISTS provider TEXT,
      ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT,
      ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT,
      ADD COLUMN IF NOT EXISTS quote_id UUID,
      ADD COLUMN IF NOT EXISTS payment_link_id UUID,
      ADD COLUMN IF NOT EXISTS consulting_service_id UUID,
      ADD COLUMN IF NOT EXISTS locality_mode TEXT,
      ADD COLUMN IF NOT EXISTS display_currency TEXT,
      ADD COLUMN IF NOT EXISTS display_amount NUMERIC(12, 2),
      ADD COLUMN IF NOT EXISTS fx_rate NUMERIC,
      ADD COLUMN IF NOT EXISTS charge_amount_sen INTEGER,
      ADD COLUMN IF NOT EXISTS duplicate_payment BOOLEAN NOT NULL DEFAULT FALSE
  `);

  await runNeonQuery(`
    ALTER TABLE payments
      ALTER COLUMN stripe_session_id DROP NOT NULL
  `).catch(() => undefined);

  await runNeonQuery(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_stripe_payment_intent
      ON payments (stripe_payment_intent_id)
      WHERE stripe_payment_intent_id IS NOT NULL
  `);
  await runNeonQuery(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_stripe_session
      ON payments (stripe_session_id)
      WHERE stripe_session_id IS NOT NULL
  `);
  await runNeonQuery(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_razorpay_payment
      ON payments (razorpay_payment_id)
      WHERE razorpay_payment_id IS NOT NULL
  `);
  await runNeonQuery(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_razorpay_order
      ON payments (razorpay_order_id)
      WHERE razorpay_order_id IS NOT NULL
  `);

  await runNeonQuery(`
    CREATE TABLE IF NOT EXISTS payment_quotes (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'expired')),
      locality_mode TEXT,
      training_table TEXT,
      training_id UUID,
      consulting_service_id UUID,
      referral_code TEXT,
      referral_partner_id UUID,
      payment_link_id UUID,
      pax INTEGER NOT NULL DEFAULT 1,
      title TEXT,
      display_currency TEXT NOT NULL,
      display_amount NUMERIC(12, 2) NOT NULL,
      charge_currency TEXT NOT NULL DEFAULT 'myr',
      charge_amount NUMERIC(12, 2) NOT NULL,
      charge_amount_sen INTEGER NOT NULL,
      fx_rate NUMERIC,
      fx_source TEXT,
      fx_quote_id TEXT,
      quoted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL,
      stripe_payment_intent_id TEXT,
      razorpay_order_id TEXT,
      customer_name TEXT,
      customer_email TEXT,
      paid_provider TEXT,
      duplicate_payment BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await runNeonQuery(`
    CREATE INDEX IF NOT EXISTS idx_payment_quotes_status_expires
      ON payment_quotes (status, expires_at)
  `);
  await runNeonQuery(`
    CREATE INDEX IF NOT EXISTS idx_payment_quotes_payment_link
      ON payment_quotes (payment_link_id)
  `);

  paymentSchemaReady = true;
}
