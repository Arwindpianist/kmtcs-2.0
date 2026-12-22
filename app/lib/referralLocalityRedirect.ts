import { redirect } from 'next/navigation';
import { getReferralPartnerByCode } from '@/app/lib/db/referralRepository';
import {
  canonicalizeReferralLocality,
  resolveLocalityMode,
} from '@/app/lib/trainingPresentation';

export type PageSearchParams = {
  [key: string]: string | string[] | undefined;
};

function firstSearchParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return String(value[0] || '').trim();
  return String(value || '').trim();
}

function appendSearchParams(target: URLSearchParams, searchParams: PageSearchParams) {
  for (const [key, value] of Object.entries(searchParams)) {
    if (value == null) continue;
    if (Array.isArray(value)) {
      for (const item of value) target.append(key, item);
    } else {
      target.append(key, value);
    }
  }
}

export async function redirectReferralLocalityIfNeeded(options: {
  pathname: string;
  searchParams: PageSearchParams;
  skipIfPaymentLink?: boolean;
}) {
  const { pathname, searchParams, skipIfPaymentLink } = options;

  if (skipIfPaymentLink && firstSearchParam(searchParams.payment_link_id)) {
    return;
  }

  const referralCode = firstSearchParam(searchParams.ref).toUpperCase();
  if (!referralCode) return;

  const partner = await getReferralPartnerByCode(referralCode);
  const requestedMode = resolveLocalityMode(firstSearchParam(searchParams.mode) || null);
  const canonical = canonicalizeReferralLocality({ requestedMode, partner });
  if (!canonical.shouldRedirect) return;

  const nextParams = new URLSearchParams();
  appendSearchParams(nextParams, searchParams);
  nextParams.set('mode', canonical.mode === 'international' ? 'intl' : 'local');
  redirect(`${pathname}?${nextParams.toString()}`);
}
