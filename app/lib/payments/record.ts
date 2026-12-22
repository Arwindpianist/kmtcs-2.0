import { ensurePaymentSchema } from '@/app/lib/db/paymentSchema';
import { runNeonQuery } from '@/app/lib/db/neon';
import { markCommissionReadyByReferral } from '@/app/lib/db/contactRepository';
import {
  getQuoteById,
  quoteMatchesPaymentContext,
  type PaymentQuoteRecord,
} from '@/app/lib/payments/quotes';
import { serverLogger } from '@/app/lib/logger';

export type RecordPaymentInput = {
  quoteId?: string | null;
  provider: 'stripe' | 'curlec';
  stripeSessionId?: string | null;
  stripePaymentIntentId?: string | null;
  razorpayPaymentId?: string | null;
  razorpayOrderId?: string | null;
  amountSen: number;
  currency: string;
  customerEmail?: string | null;
  productName?: string | null;
  paymentStatus: string;
  referralCode?: string | null;
  referralPartnerId?: string | null;
  pax?: number | null;
  trainingTable?: string | null;
  trainingId?: string | null;
  consultingServiceId?: string | null;
  paymentLinkId?: string | null;
  localityMode?: string | null;
};

function currenciesMatch(captured: string, expected: string) {
  return captured.trim().toLowerCase() === expected.trim().toLowerCase();
}

export async function markQuotePaidAtomic(quoteId: string, provider: 'stripe' | 'curlec') {
  await ensurePaymentSchema();
  const result = await runNeonQuery<PaymentQuoteRecord>(
    `
    UPDATE payment_quotes
    SET status = 'paid', paid_provider = $2
    WHERE id = $1 AND status = 'pending'
    RETURNING *
    `,
    [quoteId, provider]
  );
  return result.rows[0] ?? null;
}

async function flagDuplicateQuote(quoteId: string) {
  await runNeonQuery(
    `UPDATE payment_quotes SET duplicate_payment = TRUE WHERE id = $1`,
    [quoteId]
  );
}

async function findExistingPayment(input: RecordPaymentInput) {
  if (input.stripePaymentIntentId) {
    const result = await runNeonQuery<{ id: string }>(
      `SELECT id FROM payments WHERE stripe_payment_intent_id = $1 LIMIT 1`,
      [input.stripePaymentIntentId]
    );
    if (result.rows[0]) return result.rows[0];
  }
  if (input.stripeSessionId) {
    const result = await runNeonQuery<{ id: string }>(
      `SELECT id FROM payments WHERE stripe_session_id = $1 LIMIT 1`,
      [input.stripeSessionId]
    );
    if (result.rows[0]) return result.rows[0];
  }
  if (input.razorpayPaymentId) {
    const result = await runNeonQuery<{ id: string }>(
      `SELECT id FROM payments WHERE razorpay_payment_id = $1 LIMIT 1`,
      [input.razorpayPaymentId]
    );
    if (result.rows[0]) return result.rows[0];
  }
  if (input.razorpayOrderId) {
    const result = await runNeonQuery<{ id: string }>(
      `SELECT id FROM payments WHERE razorpay_order_id = $1 LIMIT 1`,
      [input.razorpayOrderId]
    );
    if (result.rows[0]) return result.rows[0];
  }
  return null;
}

export async function recordVerifiedPayment(input: RecordPaymentInput) {
  await ensurePaymentSchema();

  const quote = input.quoteId ? await getQuoteById(input.quoteId) : null;
  if (input.quoteId && !quote) {
    throw new Error('Payment quote not found');
  }

  if (quote) {
    if (input.amountSen !== quote.charge_amount_sen) {
      throw new Error('Captured amount does not match the locked quote');
    }
    if (!currenciesMatch(input.currency, quote.charge_currency || 'myr')) {
      throw new Error('Captured currency does not match the locked quote');
    }
    if (
      !quoteMatchesPaymentContext(quote, {
        trainingTable: input.trainingTable,
        trainingId: input.trainingId,
        consultingServiceId: input.consultingServiceId,
        referralCode: input.referralCode,
        paymentLinkId: input.paymentLinkId,
        localityMode: input.localityMode,
        pax: input.pax,
      })
    ) {
      throw new Error('Payment details do not match the locked quote');
    }
  }

  const existing = await findExistingPayment(input);
  if (existing) {
    return { paymentId: existing.id, duplicate: false, alreadyRecorded: true, quote };
  }

  let duplicate = false;
  if (quote) {
    const paid = await markQuotePaidAtomic(quote.id, input.provider);
    if (!paid) {
      const latest = await getQuoteById(quote.id);
      if (latest?.paid_provider && latest.paid_provider !== input.provider) {
        duplicate = true;
        await flagDuplicateQuote(quote.id);
      } else if (latest?.status === 'paid' && latest.paid_provider === input.provider) {
        const again = await findExistingPayment(input);
        if (again) {
          return { paymentId: again.id, duplicate: false, alreadyRecorded: true, quote: latest };
        }
      } else if (latest?.status === 'paid') {
        duplicate = true;
        await flagDuplicateQuote(quote.id);
      }
    }
  }

  try {
    const inserted = await runNeonQuery<{ id: string }>(
      `
      INSERT INTO payments (
        stripe_session_id,
        stripe_payment_intent_id,
        razorpay_payment_id,
        razorpay_order_id,
        amount_total,
        currency,
        customer_email,
        product_name,
        payment_status,
        referral_code,
        referral_partner_id,
        pax,
        training_table,
        training_id,
        provider,
        quote_id,
        payment_link_id,
        consulting_service_id,
        locality_mode,
        display_currency,
        display_amount,
        fx_rate,
        charge_amount_sen,
        duplicate_payment
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24
      )
      RETURNING id
      `,
      [
        input.stripeSessionId || null,
        input.stripePaymentIntentId || null,
        input.razorpayPaymentId || null,
        input.razorpayOrderId || null,
        input.amountSen,
        input.currency.toLowerCase(),
        input.customerEmail || quote?.customer_email || null,
        input.productName || quote?.title || 'Payment',
        input.paymentStatus,
        input.referralCode || quote?.referral_code || null,
        input.referralPartnerId || quote?.referral_partner_id || null,
        input.pax || quote?.pax || 1,
        input.trainingTable || quote?.training_table || null,
        input.trainingId || quote?.training_id || null,
        input.provider,
        quote?.id || null,
        quote?.payment_link_id || null,
        quote?.consulting_service_id || null,
        quote?.locality_mode || null,
        quote?.display_currency || null,
        quote?.display_amount || null,
        quote?.fx_rate || null,
        input.amountSen,
        duplicate,
      ]
    );

    const referralCode = input.referralCode || quote?.referral_code || null;
    if (referralCode && !duplicate) {
      await markCommissionReadyByReferral({
        referralCode,
        email: input.customerEmail || quote?.customer_email || null,
        trainingId: input.trainingId || quote?.training_id || null,
      });
    }

    return {
      paymentId: inserted.rows[0]?.id || null,
      duplicate,
      alreadyRecorded: false,
      quote,
    };
  } catch (error) {
    const again = await findExistingPayment(input);
    if (again) {
      return { paymentId: again.id, duplicate: false, alreadyRecorded: true, quote };
    }
    serverLogger.error('Failed to record payment:', error);
    throw error;
  }
}
