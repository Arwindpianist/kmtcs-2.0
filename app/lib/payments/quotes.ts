import { ensurePaymentSchema } from '@/app/lib/db/paymentSchema';
import { runNeonQuery } from '@/app/lib/db/neon';
import { convertUsdToMyr, quoteExpiryDate, quoteUsdToMyr } from '@/app/lib/payments/fx';
import { roundMyr, toSen } from '@/app/lib/payments/money';
import { priceCheckout, type CheckoutRequest, type PricedCheckout } from '@/app/lib/payments/pricing';

export type PaymentQuoteRecord = {
  id: string;
  status: 'pending' | 'paid' | 'expired';
  locality_mode: string | null;
  training_table: string | null;
  training_id: string | null;
  consulting_service_id: string | null;
  referral_code: string | null;
  referral_partner_id: string | null;
  payment_link_id: string | null;
  pax: number;
  title: string | null;
  display_currency: string;
  display_amount: number;
  charge_currency: string;
  charge_amount: number;
  charge_amount_sen: number;
  fx_rate: number | null;
  fx_source: string | null;
  fx_quote_id: string | null;
  quoted_at: string;
  expires_at: string;
  stripe_payment_intent_id: string | null;
  razorpay_order_id: string | null;
  customer_name: string | null;
  customer_email: string | null;
  paid_provider: string | null;
  duplicate_payment: boolean;
};

function mapQuote(row: PaymentQuoteRecord): PaymentQuoteRecord {
  return {
    ...row,
    pax: Number(row.pax) || 1,
    display_amount: Number(row.display_amount),
    charge_amount: Number(row.charge_amount),
    charge_amount_sen: Number(row.charge_amount_sen),
    fx_rate: row.fx_rate == null ? null : Number(row.fx_rate),
    duplicate_payment: Boolean(row.duplicate_payment),
  };
}

export async function getQuoteById(id: string) {
  await ensurePaymentSchema();
  const result = await runNeonQuery<PaymentQuoteRecord>(
    'SELECT * FROM payment_quotes WHERE id = $1 LIMIT 1',
    [id]
  );
  return result.rows[0] ? mapQuote(result.rows[0]) : null;
}

export function quoteMatchesCheckout(quote: PaymentQuoteRecord, priced: PricedCheckout) {
  return (
    (quote.training_table || null) === priced.trainingTable &&
    (quote.training_id || null) === priced.trainingId &&
    (quote.consulting_service_id || null) === priced.consultingServiceId &&
    (quote.referral_code || null) === priced.referralCode &&
    (quote.payment_link_id || null) === priced.paymentLinkId &&
    (quote.locality_mode || null) === priced.localityMode &&
    Number(quote.pax) === priced.pax &&
    quote.display_currency === priced.displayCurrency &&
    Number(quote.display_amount) === Number(priced.displayAmount)
  );
}

export type PaymentContextFields = {
  trainingTable?: string | null;
  trainingId?: string | null;
  consultingServiceId?: string | null;
  referralCode?: string | null;
  paymentLinkId?: string | null;
  localityMode?: string | null;
  pax?: number | null;
};

function present(value: string | number | null | undefined) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'number') return Number.isFinite(value);
  return String(value).trim() !== '';
}

export function quoteMatchesPaymentContext(quote: PaymentQuoteRecord, context: PaymentContextFields) {
  if (present(context.trainingTable) && (quote.training_table || null) !== String(context.trainingTable)) {
    return false;
  }
  if (present(context.trainingId) && (quote.training_id || null) !== String(context.trainingId)) {
    return false;
  }
  if (
    present(context.consultingServiceId) &&
    (quote.consulting_service_id || null) !== String(context.consultingServiceId)
  ) {
    return false;
  }
  if (present(context.referralCode) && (quote.referral_code || null) !== String(context.referralCode)) {
    return false;
  }
  if (present(context.paymentLinkId) && (quote.payment_link_id || null) !== String(context.paymentLinkId)) {
    return false;
  }
  if (present(context.localityMode) && (quote.locality_mode || null) !== String(context.localityMode)) {
    return false;
  }
  if (present(context.pax) && Number(quote.pax) !== Number(context.pax)) {
    return false;
  }
  return true;
}

export function isQuoteExpired(quote: PaymentQuoteRecord, now = new Date()) {
  return new Date(quote.expires_at).getTime() <= now.getTime();
}

export async function assertQuoteMatchesCheckout(quote: PaymentQuoteRecord, input: CheckoutRequest) {
  const priced = await priceCheckout(input);
  if (!quoteMatchesCheckout(quote, priced)) {
    throw new Error('Payment quote does not match this checkout');
  }
  return priced;
}

export async function createLockedQuote(params: {
  priced: PricedCheckout;
  customerName?: string | null;
  customerEmail?: string | null;
}) {
  await ensurePaymentSchema();
  const priced = params.priced;
  const quotedAt = new Date();
  const expiresAt = quoteExpiryDate(quotedAt);

  let displayAmount = priced.displayAmount;
  let chargeAmount = priced.displayAmount;
  let fxRate: number | null = null;
  let fxSource: string | null = null;
  let fxQuoteId: string | null = null;

  if (priced.chargeNeedsFx) {
    const fx = await quoteUsdToMyr();
    const converted = convertUsdToMyr(priced.displayAmount, fx.rate);
    chargeAmount = converted.myrAmount;
    fxRate = fx.rate;
    fxSource = fx.source;
    fxQuoteId = fx.fxQuoteId;
  } else {
    chargeAmount = roundMyr(priced.displayAmount);
    displayAmount = chargeAmount;
  }

  const chargeSen = toSen(chargeAmount);
  if (chargeSen <= 0) {
    throw new Error('Charge amount is invalid');
  }

  const result = await runNeonQuery<PaymentQuoteRecord>(
    `
    INSERT INTO payment_quotes (
      status, locality_mode, training_table, training_id, consulting_service_id,
      referral_code, referral_partner_id, payment_link_id, pax, title,
      display_currency, display_amount, charge_currency, charge_amount, charge_amount_sen,
      fx_rate, fx_source, fx_quote_id, quoted_at, expires_at, customer_name, customer_email
    ) VALUES (
      'pending', $1, $2, $3, $4,
      $5, $6, $7, $8, $9,
      $10, $11, 'myr', $12, $13,
      $14, $15, $16, $17, $18, $19, $20
    )
    RETURNING *
    `,
    [
      priced.localityMode,
      priced.trainingTable,
      priced.trainingId,
      priced.consultingServiceId,
      priced.referralCode,
      priced.referralPartnerId,
      priced.paymentLinkId,
      priced.pax,
      priced.title,
      priced.displayCurrency,
      displayAmount,
      chargeAmount,
      chargeSen,
      fxRate,
      fxSource,
      fxQuoteId,
      quotedAt.toISOString(),
      expiresAt.toISOString(),
      params.customerName || null,
      params.customerEmail || null,
    ]
  );

  return mapQuote(result.rows[0]);
}

export async function assertQuoteReadyForOrder(
  quoteId: string,
  options?: { allowExpiredIfStarted?: boolean }
) {
  const quote = await getQuoteById(quoteId);
  if (!quote) throw new Error('Payment quote not found');
  if (quote.status === 'paid') throw new Error('This checkout has already been paid');
  const started = Boolean(quote.stripe_payment_intent_id || quote.razorpay_order_id);
  if (isQuoteExpired(quote) && !(options?.allowExpiredIfStarted && started)) {
    throw new Error('This payment quote has expired. Request a new quote.');
  }
  return quote;
}

export async function attachProcessorOrder(
  quoteId: string,
  fields: { stripePaymentIntentId?: string | null; razorpayOrderId?: string | null }
) {
  await ensurePaymentSchema();
  const result = await runNeonQuery<PaymentQuoteRecord>(
    `
    UPDATE payment_quotes
    SET
      stripe_payment_intent_id = COALESCE($2, stripe_payment_intent_id),
      razorpay_order_id = COALESCE($3, razorpay_order_id)
    WHERE id = $1
    RETURNING *
    `,
    [quoteId, fields.stripePaymentIntentId ?? null, fields.razorpayOrderId ?? null]
  );
  return result.rows[0] ? mapQuote(result.rows[0]) : null;
}
