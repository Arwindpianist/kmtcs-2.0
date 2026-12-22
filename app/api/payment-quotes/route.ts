import { NextResponse } from 'next/server';
import { priceCheckout } from '@/app/lib/payments/pricing';
import { createLockedQuote } from '@/app/lib/payments/quotes';
import { FxUnavailableError } from '@/app/lib/payments/fx';
import { serverLogger } from '@/app/lib/logger';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const priced = await priceCheckout(body);
    const quote = await createLockedQuote({
      priced,
      customerName: typeof body.customer_name === 'string' ? body.customer_name.trim() : null,
      customerEmail:
        typeof body.customer_email === 'string' ? body.customer_email.trim().toLowerCase() : null,
    });

    return NextResponse.json({
      quoteId: quote.id,
      title: quote.title,
      pax: quote.pax,
      displayCurrency: quote.display_currency,
      displayAmount: quote.display_amount,
      chargeCurrency: quote.charge_currency,
      chargeAmount: quote.charge_amount,
      chargeAmountSen: quote.charge_amount_sen,
      fxRate: quote.fx_rate,
      expiresAt: quote.expires_at,
      localityMode: quote.locality_mode,
    });
  } catch (error) {
    if (error instanceof FxUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    const message = error instanceof Error ? error.message : 'Failed to create payment quote';
    const status =
      message.includes('not found') || message.includes('required') || message.includes('available')
        ? 400
        : 400;
    serverLogger.error('payment-quotes error:', error);
    return NextResponse.json({ error: message }, { status });
  }
}
