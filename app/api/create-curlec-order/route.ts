import { NextResponse } from 'next/server';
import {
  createCurlecOrder,
  fetchCurlecOrder,
  getCurlecPublicKey,
  isCurlecConfigured,
} from '@/app/lib/payments/curlec';
import { isUuid } from '@/app/lib/payments/money';
import {
  assertQuoteMatchesCheckout,
  assertQuoteReadyForOrder,
  attachProcessorOrder,
  isQuoteExpired,
} from '@/app/lib/payments/quotes';
import { serverLogger } from '@/app/lib/logger';

export async function POST(request: Request) {
  try {
    if (!isCurlecConfigured()) {
      return NextResponse.json({ error: 'Razorpay Curlec is currently unavailable' }, { status: 503 });
    }

    const body = await request.json();
    const quoteId = String(body.quote_id || '').trim();
    if (!isUuid(quoteId)) {
      return NextResponse.json({ error: 'A valid quote_id is required' }, { status: 400 });
    }

    const quote = await assertQuoteReadyForOrder(quoteId, { allowExpiredIfStarted: true });
    await assertQuoteMatchesCheckout(quote, body);
    const customerEmail =
      typeof body.customer_email === 'string' ? body.customer_email.trim().toLowerCase() : quote.customer_email || '';
    const customerName =
      typeof body.customer_name === 'string' ? body.customer_name.trim() : quote.customer_name || '';

    if (isQuoteExpired(quote)) {
      if (!quote.razorpay_order_id) {
        return NextResponse.json(
          { error: 'This payment quote has expired. Request a new quote.' },
          { status: 400 }
        );
      }
      const existing = await fetchCurlecOrder(quote.razorpay_order_id);
      return NextResponse.json({
        orderId: existing.id,
        amount: quote.charge_amount_sen,
        currency: 'MYR',
        keyId: getCurlecPublicKey(),
        quoteId: quote.id,
        title: quote.title,
        customerName,
        customerEmail,
      });
    }

    const order = await createCurlecOrder({
      amountSen: quote.charge_amount_sen,
      receipt: quote.id.replace(/-/g, '').slice(0, 40),
      notes: {
        quote_id: quote.id,
        title: (quote.title || 'Payment').slice(0, 250),
        customer_email: customerEmail,
        customer_name: customerName,
        payment_link_id: quote.payment_link_id || '',
        training_table: quote.training_table || '',
        training_id: quote.training_id || '',
        consulting_service_id: quote.consulting_service_id || '',
        referral_code: quote.referral_code || '',
        locality_mode: quote.locality_mode || '',
        pax: String(quote.pax),
      },
    });

    await attachProcessorOrder(quote.id, { razorpayOrderId: String(order.id) });

    return NextResponse.json({
      orderId: order.id,
      amount: quote.charge_amount_sen,
      currency: 'MYR',
      keyId: getCurlecPublicKey(),
      quoteId: quote.id,
      title: quote.title,
      customerName,
      customerEmail,
    });
  } catch (error) {
    serverLogger.error('Create Curlec order error:', error);
    const message = error instanceof Error ? error.message : 'Failed to create Curlec order';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
