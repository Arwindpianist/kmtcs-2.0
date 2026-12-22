import { NextResponse } from 'next/server';
import {
  assertQuoteMatchesCheckout,
  assertQuoteReadyForOrder,
  attachProcessorOrder,
  isQuoteExpired,
} from '@/app/lib/payments/quotes';
import { getStripeClient } from '@/app/lib/payments/stripeClient';
import { isUuid } from '@/app/lib/payments/money';
import { serverLogger } from '@/app/lib/logger';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const quoteId = String(body.quote_id || '').trim();
    if (!isUuid(quoteId)) {
      return NextResponse.json({ error: 'A valid quote_id is required' }, { status: 400 });
    }

    const quote = await assertQuoteReadyForOrder(quoteId, { allowExpiredIfStarted: true });
    await assertQuoteMatchesCheckout(quote, body);
    const stripe = getStripeClient();
    const customerEmail =
      typeof body.customer_email === 'string' ? body.customer_email.trim().toLowerCase() : quote.customer_email || '';
    const customerName =
      typeof body.customer_name === 'string' ? body.customer_name.trim() : quote.customer_name || '';

    if (quote.stripe_payment_intent_id) {
      const existing = await stripe.paymentIntents.retrieve(quote.stripe_payment_intent_id);
      if (existing.status !== 'canceled' && existing.client_secret) {
        return NextResponse.json({
          clientSecret: existing.client_secret,
          paymentIntentId: existing.id,
          amount: quote.charge_amount,
          currency: 'myr',
          chargeAmountSen: quote.charge_amount_sen,
          quoteId: quote.id,
        });
      }
    }

    if (isQuoteExpired(quote)) {
      return NextResponse.json(
        { error: 'This payment quote has expired. Request a new quote.' },
        { status: 400 }
      );
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount: quote.charge_amount_sen,
      currency: 'myr',
      automatic_payment_methods: { enabled: true },
      receipt_email: customerEmail || undefined,
      metadata: {
        quote_id: quote.id,
        training_table: quote.training_table || '',
        training_id: quote.training_id || '',
        consulting_service_id: quote.consulting_service_id || '',
        payment_link_id: quote.payment_link_id || '',
        title: quote.title || 'Payment',
        referral_code: quote.referral_code || '',
        referral_partner_id: quote.referral_partner_id || '',
        locality_mode: quote.locality_mode || '',
        currency: 'myr',
        pax: String(quote.pax),
        display_currency: quote.display_currency,
        display_amount: String(quote.display_amount),
        charge_amount_sen: String(quote.charge_amount_sen),
        customer_name: customerName,
        customer_email: customerEmail,
      },
    });

    await attachProcessorOrder(quote.id, { stripePaymentIntentId: paymentIntent.id });

    return NextResponse.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      amount: quote.charge_amount,
      currency: 'myr',
      chargeAmountSen: quote.charge_amount_sen,
      quoteId: quote.id,
    });
  } catch (err: unknown) {
    serverLogger.error('Create payment intent error:', err);
    const message = err instanceof Error ? err.message : 'Failed to create payment intent';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
