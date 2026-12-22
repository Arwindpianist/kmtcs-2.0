import { serverLogger } from '@/app/lib/logger';
import { roundMyr, toSen } from '@/app/lib/payments/money';

const FX_QUOTE_VERSION = '2025-12-15.preview';
const QUOTE_TTL_MS = 10 * 60 * 1000;

export type FxQuoteResult = {
  rate: number;
  source: 'stripe_fx_quotes' | 'stripe_informational';
  fxQuoteId: string | null;
};

export class FxUnavailableError extends Error {
  constructor(message = 'Unable to lock a USD to MYR exchange rate. Checkout is unavailable until a live rate can be retrieved.') {
    super(message);
    this.name = 'FxUnavailableError';
  }
}

async function createStripeFxQuote(lockDuration: 'five_minutes' | 'none'): Promise<FxQuoteResult | null> {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return null;

  const body = new URLSearchParams();
  body.set('to_currency', 'myr');
  body.append('from_currencies[]', 'usd');
  body.set('lock_duration', lockDuration);

  const response = await fetch('https://api.stripe.com/v1/fx_quotes', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secret}`,
      'Stripe-Version': FX_QUOTE_VERSION,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });

  const payload = (await response.json()) as {
    id?: string;
    rates?: { usd?: { exchange_rate?: number } };
    error?: { message?: string };
  };

  if (!response.ok) {
    serverLogger.error('Stripe FX quote request failed:', payload.error?.message || response.status);
    return null;
  }

  const rate = Number(payload.rates?.usd?.exchange_rate);
  if (!Number.isFinite(rate) || rate <= 0) {
    return null;
  }

  return {
    rate,
    source: lockDuration === 'none' ? 'stripe_informational' : 'stripe_fx_quotes',
    fxQuoteId: payload.id || null,
  };
}

export async function quoteUsdToMyr(): Promise<FxQuoteResult> {
  try {
    const locked = await createStripeFxQuote('five_minutes');
    if (locked) return locked;
  } catch (error) {
    serverLogger.error('Stripe FX Quotes unavailable:', error);
  }

  try {
    const informational = await createStripeFxQuote('none');
    if (informational) return informational;
  } catch (error) {
    serverLogger.error('Stripe informational FX rate unavailable:', error);
  }

  throw new FxUnavailableError();
}

export function quoteExpiryDate(from = new Date()): Date {
  return new Date(from.getTime() + QUOTE_TTL_MS);
}

export function convertUsdToMyr(usdAmount: number, rate: number): { myrAmount: number; sen: number } {
  const myrAmount = roundMyr(usdAmount * rate);
  return { myrAmount, sen: toSen(myrAmount) };
}
