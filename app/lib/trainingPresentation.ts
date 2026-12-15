import type { IntlCurrency, ReferralPartnerRecord } from '@/app/lib/db/referralRepository';

export type LocalityMode = 'local' | 'international';

export type TrainingPresentation = {
  mode: LocalityMode;
  durationDays: number;
  durationLabel: string;
  showPrice: boolean;
  unitPrice: number | null;
  currency: IntlCurrency | null;
  showHrdcorp: boolean;
  primaryCta: 'quote' | 'payment';
  partner: ReferralPartnerRecord | null;
};

const LOCAL_DURATION_DAYS = 3;

export function resolveLocalityMode(value: string | null | undefined): LocalityMode {
  const raw = String(value || '').trim().toLowerCase();
  if (raw === 'intl' || raw === 'international' || raw === 'i') return 'international';
  return 'local';
}

export function buildTrainingPresentation(params: {
  mode: LocalityMode;
  partner?: ReferralPartnerRecord | null;
  catalogHrdcorpApprovalNo?: string | null;
}): TrainingPresentation {
  const partner = params.partner ?? null;

  if (params.mode === 'international') {
    const durationDays = partner?.intl_duration_days || 5;
    const unitPrice =
      partner?.intl_price != null && Number.isFinite(Number(partner.intl_price))
        ? Number(partner.intl_price)
        : null;
    return {
      mode: 'international',
      durationDays,
      durationLabel: `${durationDays} day${durationDays === 1 ? '' : 's'}`,
      showPrice: unitPrice != null,
      unitPrice,
      currency: partner?.intl_currency || 'usd',
      showHrdcorp: false,
      primaryCta: 'payment',
      partner,
    };
  }

  return {
    mode: 'local',
    durationDays: LOCAL_DURATION_DAYS,
    durationLabel: `${LOCAL_DURATION_DAYS} days`,
    showPrice: false,
    unitPrice: null,
    currency: null,
    showHrdcorp: Boolean(params.catalogHrdcorpApprovalNo?.trim()),
    primaryCta: 'quote',
    partner,
  };
}

export function formatMoney(amount: number, currency: IntlCurrency | string) {
  const code = String(currency || 'usd').toUpperCase();
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${code} ${amount.toFixed(2)}`;
  }
}

export function buildTrainingPath(trainingTable: string, trainingId: string, mode: LocalityMode) {
  const base =
    trainingTable === 'non_technical_trainings'
      ? `/services/non-technical-trainings/${trainingId}`
      : `/services/technical-trainings/${trainingId}`;
  if (mode === 'international') {
    return `${base}?mode=intl`;
  }
  return base;
}

export function buildPaymentPath(params: {
  trainingTable: string;
  trainingId: string;
  referralCode: string;
  mode: LocalityMode;
}) {
  const q = new URLSearchParams({
    training_table: params.trainingTable,
    training_id: params.trainingId,
    ref: params.referralCode,
    mode: params.mode === 'international' ? 'intl' : 'local',
  });
  return `/payment?${q.toString()}`;
}
