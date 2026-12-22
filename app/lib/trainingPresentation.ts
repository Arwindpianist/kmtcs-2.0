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

export type ReferralLocalityPartner = {
  status: string;
  enable_local_links: boolean;
  enable_international_links: boolean;
};

export function canonicalizeReferralLocality(params: {
  requestedMode: LocalityMode;
  partner?: ReferralLocalityPartner | null;
}): { mode: LocalityMode; shouldRedirect: boolean } {
  const partner = params.partner ?? null;
  if (!partner || partner.status !== 'approved') {
    return { mode: params.requestedMode, shouldRedirect: false };
  }

  const localEnabled = Boolean(partner.enable_local_links);
  const internationalEnabled = Boolean(partner.enable_international_links);

  if (internationalEnabled && !localEnabled) {
    return {
      mode: 'international',
      shouldRedirect: params.requestedMode !== 'international',
    };
  }

  if (localEnabled && !internationalEnabled) {
    return {
      mode: 'local',
      shouldRedirect: params.requestedMode === 'international',
    };
  }

  return { mode: params.requestedMode, shouldRedirect: false };
}

export function coerceLocalityModeForPartner(
  requestedMode: LocalityMode,
  partner?: ReferralLocalityPartner | null
): LocalityMode {
  return canonicalizeReferralLocality({ requestedMode, partner }).mode;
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
      currency: 'usd',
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
    const formatted = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      // Avoid bare "$" — always show the currency code for USD (and similar symbols)
      ...(code === 'USD' ? { currencyDisplay: 'code' as const } : {}),
    }).format(amount);
    // Some environments still emit "$1,234.00" for USD — force the code prefix
    if (code === 'USD' && formatted.includes('$') && !/\bUSD\b/.test(formatted)) {
      return `USD ${formatted.replace(/^\s*\$/, '').trim()}`;
    }
    return formatted;
  } catch {
    return `${code} ${Number(amount).toFixed(2)}`;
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
