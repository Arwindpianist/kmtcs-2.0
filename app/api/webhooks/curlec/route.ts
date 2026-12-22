import { NextResponse } from 'next/server';
import { fetchCurlecPayment, verifyCurlecWebhookSignature } from '@/app/lib/payments/curlec';
import { getQuoteById } from '@/app/lib/payments/quotes';
import { recordVerifiedPayment } from '@/app/lib/payments/record';
import { runNeonQuery } from '@/app/lib/db/neon';
import { ensurePaymentSchema } from '@/app/lib/db/paymentSchema';
import { serverLogger } from '@/app/lib/logger';

export const runtime = 'nodejs';

async function quoteIdFromOrder(orderId: string | null | undefined, notesQuoteId?: string | null) {
  if (notesQuoteId) return notesQuoteId;
  if (!orderId) return null;
  await ensurePaymentSchema();
  const result = await runNeonQuery<{ id: string }>(
    `SELECT id FROM payment_quotes WHERE razorpay_order_id = $1 LIMIT 1`,
    [orderId]
  );
  return result.rows[0]?.id || null;
}

export async function POST(request: Request) {
  if (!process.env.RAZORPAY_CURLEC_WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Curlec webhook is not configured' }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature');
  if (!verifyCurlecWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: 'Invalid Curlec webhook signature' }, { status: 400 });
  }

  try {
    const event = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: { entity?: Record<string, unknown> };
        order?: { entity?: Record<string, unknown> };
      };
    };

    if (event.event === 'payment.captured') {
      const payment = event.payload?.payment?.entity || {};
      const paymentId = String(payment.id || '');
      const orderId = String(payment.order_id || '');
      const notes = (payment.notes || {}) as Record<string, string>;
      const quoteId = await quoteIdFromOrder(orderId, notes.quote_id || null);
      const fetched = paymentId ? await fetchCurlecPayment(paymentId) : payment;
      const quote = quoteId ? await getQuoteById(quoteId) : null;

      const fetchedNotes = ((fetched as { notes?: Record<string, string> }).notes || notes) as Record<
        string,
        string
      >;
      await recordVerifiedPayment({
        quoteId,
        provider: 'curlec',
        razorpayPaymentId: paymentId,
        razorpayOrderId: orderId || null,
        amountSen: Number(fetched.amount || payment.amount || 0),
        currency: String(fetched.currency || payment.currency || 'MYR'),
        customerEmail: quote?.customer_email || fetchedNotes.customer_email || notes.customer_email || null,
        productName: quote?.title || fetchedNotes.title || notes.title || 'Payment',
        paymentStatus: String(fetched.status || payment.status || 'captured'),
        referralCode: fetchedNotes.referral_code || quote?.referral_code || null,
        pax: fetchedNotes.pax ? Number(fetchedNotes.pax) : quote?.pax || null,
        trainingTable: fetchedNotes.training_table || quote?.training_table || null,
        trainingId: fetchedNotes.training_id || quote?.training_id || null,
        consultingServiceId: fetchedNotes.consulting_service_id || quote?.consulting_service_id || null,
        paymentLinkId: fetchedNotes.payment_link_id || quote?.payment_link_id || null,
        localityMode: fetchedNotes.locality_mode || quote?.locality_mode || null,
      });
    }

    if (event.event === 'order.paid') {
      const order = event.payload?.order?.entity || {};
      const orderId = String(order.id || '');
      const notes = (order.notes || {}) as Record<string, string>;
      const quoteId = await quoteIdFromOrder(orderId, notes.quote_id || null);
      const quote = quoteId ? await getQuoteById(quoteId) : null;
      const paymentId = String(order.payment_id || notes.payment_id || '');

      if (paymentId) {
        const fetched = await fetchCurlecPayment(paymentId);
        const fetchedNotes = ((fetched as { notes?: Record<string, string> }).notes || notes) as Record<
          string,
          string
        >;
        await recordVerifiedPayment({
          quoteId,
          provider: 'curlec',
          razorpayPaymentId: paymentId,
          razorpayOrderId: orderId || null,
          amountSen: Number(fetched.amount || 0),
          currency: String(fetched.currency || 'MYR'),
          customerEmail: quote?.customer_email || fetchedNotes.customer_email || notes.customer_email || null,
          productName: quote?.title || fetchedNotes.title || notes.title || 'Payment',
          paymentStatus: String(fetched.status || 'captured'),
          referralCode: fetchedNotes.referral_code || quote?.referral_code || null,
          pax: fetchedNotes.pax ? Number(fetchedNotes.pax) : quote?.pax || null,
          trainingTable: fetchedNotes.training_table || quote?.training_table || null,
          trainingId: fetchedNotes.training_id || quote?.training_id || null,
          consultingServiceId: fetchedNotes.consulting_service_id || quote?.consulting_service_id || null,
          paymentLinkId: fetchedNotes.payment_link_id || quote?.payment_link_id || null,
          localityMode: fetchedNotes.locality_mode || quote?.locality_mode || null,
        });
      } else if (quote) {
        await recordVerifiedPayment({
          quoteId: quote.id,
          provider: 'curlec',
          razorpayOrderId: orderId || null,
          amountSen: Number(order.amount || quote.charge_amount_sen),
          currency: String(order.currency || 'MYR'),
          customerEmail: quote.customer_email,
          productName: quote.title,
          paymentStatus: 'paid',
          referralCode: quote.referral_code,
          pax: quote.pax,
          trainingTable: quote.training_table,
          trainingId: quote.training_id,
          consultingServiceId: quote.consulting_service_id,
          paymentLinkId: quote.payment_link_id,
          localityMode: quote.locality_mode,
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    serverLogger.error('Curlec webhook error:', error);
    const message = error instanceof Error ? error.message : 'Invalid Curlec webhook';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
