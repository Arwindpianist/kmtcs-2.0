import { NextResponse } from 'next/server';
import { priceCheckout } from '@/app/lib/payments/pricing';
import { createLockedQuote } from '@/app/lib/payments/quotes';
import { FxUnavailableError } from '@/app/lib/payments/fx';
import { getStripeClient } from '@/app/lib/payments/stripeClient';
import { publicOrigin } from '@/app/lib/payments/money';
import { serverLogger } from '@/app/lib/logger';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const priced = await priceCheckout({
      consulting_service_id: body.consulting_service_id || body.serviceId,
    });
    const quote = await createLockedQuote({
      priced,
      customerName: typeof body.customer_name === 'string' ? body.customer_name.trim() : null,
      customerEmail:
        typeof body.customer_email === 'string' ? body.customer_email.trim().toLowerCase() : null,
    });

    const stripe = getStripeClient();
    const origin = publicOrigin(request);
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'myr',
            product_data: {
              name: priced.title,
            },
            unit_amount: quote.charge_amount_sen,
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${origin}/success?session_id={CHECKOUT_SESSION_ID}&quote_id=${quote.id}`,
      cancel_url: `${origin}/services/consulting/${priced.consultingServiceId}?canceled=true`,
      metadata: {
        quote_id: quote.id,
        serviceId: priced.consultingServiceId || '',
        consulting_service_id: priced.consultingServiceId || '',
        serviceType: 'consulting',
        title: priced.title,
        currency: 'myr',
        pax: '1',
      },
    });

    return NextResponse.json({ url: session.url, quoteId: quote.id });
  } catch (err: unknown) {
    if (err instanceof FxUnavailableError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    serverLogger.error('Create checkout session error:', err);
    const message = err instanceof Error ? err.message : 'Failed to create checkout session';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
