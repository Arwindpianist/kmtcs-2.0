import {
  courseEnablesLocality,
  getCatalogRecordById,
  type CatalogLocality,
} from '@/app/lib/db/catalogRepository';
import { getPaymentLinkById } from '@/app/lib/db/paymentLinkRepository';
import { getReferralPartnerByCode } from '@/app/lib/db/referralRepository';
import { runNeonQuery } from '@/app/lib/db/neon';
import { clampPax, parsePositiveAmount } from '@/app/lib/payments/money';
import {
  coerceLocalityModeForPartner,
  resolveLocalityMode,
  type LocalityMode,
} from '@/app/lib/trainingPresentation';

export type CheckoutKind = 'training' | 'payment_link' | 'consulting';

export type PricedCheckout = {
  kind: CheckoutKind;
  title: string;
  localityMode: LocalityMode | null;
  trainingTable: string | null;
  trainingId: string | null;
  consultingServiceId: string | null;
  referralCode: string | null;
  referralPartnerId: string | null;
  paymentLinkId: string | null;
  pax: number;
  displayCurrency: 'usd' | 'myr';
  displayAmount: number;
  chargeNeedsFx: boolean;
  durationDays: number | null;
  partnerName: string | null;
  canPayNow: boolean;
};

export type CheckoutRequest = {
  training_table?: unknown;
  training_id?: unknown;
  referral_code?: unknown;
  mode?: unknown;
  pax?: unknown;
  payment_link_id?: unknown;
  consulting_service_id?: unknown;
};

function asTable(value: unknown): 'technical_trainings' | 'non_technical_trainings' | null {
  const table = String(value || '').trim();
  if (table === 'technical_trainings' || table === 'non_technical_trainings') return table;
  return null;
}

export async function priceCheckout(input: CheckoutRequest): Promise<PricedCheckout> {
  const paymentLinkId = String(input.payment_link_id || '').trim();
  if (paymentLinkId) {
    return pricePaymentLink(paymentLinkId, clampPax(input.pax));
  }

  const consultingServiceId = String(input.consulting_service_id || '').trim();
  if (consultingServiceId) {
    return priceConsulting(consultingServiceId);
  }

  const table = asTable(input.training_table);
  const trainingId = String(input.training_id || '').trim();
  if (!table || !trainingId) {
    throw new Error('training_table and training_id are required');
  }

  const pax = clampPax(input.pax);
  const referralCode =
    typeof input.referral_code === 'string' && input.referral_code.trim()
      ? input.referral_code.trim().toUpperCase()
      : null;
  const partner = referralCode ? await getReferralPartnerByCode(referralCode) : null;
  const mode = coerceLocalityModeForPartner(
    resolveLocalityMode(typeof input.mode === 'string' ? input.mode : null),
    partner
  );

  const lookup = await getCatalogRecordById(table, trainingId);
  const training = lookup.data as {
    id: string;
    title: string;
    status?: boolean;
    enable_local?: boolean;
    enable_international?: boolean;
  } | null;
  if (!training) throw new Error('Training not found');
  if (training.status === false) throw new Error('Training is not available');
  if (!courseEnablesLocality(training, mode as CatalogLocality)) {
    throw new Error(
      mode === 'international'
        ? 'This course is not available for international enrolment'
        : 'This course is not available for local enrolment'
    );
  }

  if (mode !== 'international') {
    throw new Error('Pay Now is only available for international referral pricing');
  }
  if (!referralCode) {
    throw new Error('Referral code is required for international payment');
  }

  if (!partner || partner.status !== 'approved' || !partner.enable_international_links) {
    throw new Error('International referral partner not available');
  }
  const unitAmount = parsePositiveAmount(partner.intl_price);
  if (!unitAmount) {
    throw new Error('Partner price is not configured');
  }

  return {
    kind: 'training',
    title: training.title,
    localityMode: 'international',
    trainingTable: table,
    trainingId,
    consultingServiceId: null,
    referralCode,
    referralPartnerId: partner.id,
    paymentLinkId: null,
    pax,
    displayCurrency: 'usd',
    displayAmount: Math.round(unitAmount * pax * 100) / 100,
    chargeNeedsFx: true,
    durationDays: partner.intl_duration_days,
    partnerName: partner.company_name,
    canPayNow: true,
  };
}

async function pricePaymentLink(paymentLinkId: string, pax: number): Promise<PricedCheckout> {
  const link = await getPaymentLinkById(paymentLinkId);
  if (!link) throw new Error('Payment link not found');
  if (!link.status) throw new Error('This payment link is inactive');

  const trainingLookup = await getCatalogRecordById(link.training_table, link.training_id);
  const training = trainingLookup.data as {
    status?: boolean;
    enable_local?: boolean;
    enable_international?: boolean;
    title?: string;
  } | null;
  if (!training) throw new Error('Training not found');
  if (!courseEnablesLocality(training, link.locality_mode)) {
    throw new Error('This course is not available for the payment link locality');
  }

  const unitAmount = parsePositiveAmount(link.amount_myr);
  if (!unitAmount) throw new Error('Payment link amount is invalid');
  const quantity = link.amount_mode === 'per_head' ? pax : 1;
  const displayAmount = Math.round(unitAmount * quantity * 100) / 100;
  const international = link.locality_mode === 'international';

  return {
    kind: 'payment_link',
    title: link.training_title || String(training.title || 'Training payment'),
    localityMode: link.locality_mode,
    trainingTable: link.training_table,
    trainingId: link.training_id,
    consultingServiceId: null,
    referralCode: null,
    referralPartnerId: null,
    paymentLinkId: link.id,
    pax: quantity,
    displayCurrency: international ? 'usd' : 'myr',
    displayAmount,
    chargeNeedsFx: international,
    durationDays: link.duration_days,
    partnerName: link.company_name || link.customer_name,
    canPayNow: true,
  };
}

async function priceConsulting(consultingServiceId: string): Promise<PricedCheckout> {
  const result = await runNeonQuery<{
    id: string;
    title: string;
    price: number | string | null;
    status: boolean;
  }>(`SELECT id, title, price, status FROM consulting_services WHERE id = $1 LIMIT 1`, [
    consultingServiceId,
  ]);
  const service = result.rows[0];
  if (!service) throw new Error('Consulting service not found');
  if (service.status === false) throw new Error('Consulting service is not available');
  const price = parsePositiveAmount(service.price);
  if (!price) throw new Error('Consulting price is not configured');

  return {
    kind: 'consulting',
    title: service.title,
    localityMode: null,
    trainingTable: null,
    trainingId: null,
    consultingServiceId: service.id,
    referralCode: null,
    referralPartnerId: null,
    paymentLinkId: null,
    pax: 1,
    displayCurrency: 'myr',
    displayAmount: price,
    chargeNeedsFx: false,
    durationDays: null,
    partnerName: null,
    canPayNow: true,
  };
}
