import { NextRequest, NextResponse } from 'next/server';
import {
  fetchCurlecPayment,
  verifyCurlecCheckoutSignature,
} from '@/app/lib/payments/curlec';
import { isUuid } from '@/app/lib/payments/money';
import { getQuoteById, quoteMatchesPaymentContext } from '@/app/lib/payments/quotes';
import { recordVerifiedPayment } from '@/app/lib/payments/record';
import { serverLogger } from '@/app/lib/logger';

async function confirmCurlecPayment(params: {
  quoteId: string;
  orderId: string;
  paymentId: string;
  signature: string;
}) {
  if (!verifyCurlecCheckoutSignature({
    orderId: params.orderId,
    paymentId: params.paymentId,
    signature: params.signature,
  })) {
    throw new Error('Invalid Curlec payment signature');
  }

  const quote = await getQuoteById(params.quoteId);
  if (!quote) throw new Error('Payment quote not found');

  const payment = await fetchCurlecPayment(params.paymentId);
  const amountSen = Number(payment.amount);
  const currency = String(payment.currency || '');
  const status = String(payment.status || '');
  const notes = (payment.notes || {}) as Record<string, string>;
  if (String(payment.order_id) !== params.orderId) {
    throw new Error('Curlec payment does not belong to this order');
  }
  if (notes.quote_id && notes.quote_id !== quote.id) {
    throw new Error('Curlec payment does not match the checkout quote');
  }
  if (
    !quoteMatchesPaymentContext(quote, {
      trainingTable: notes.training_table || null,
      trainingId: notes.training_id || null,
      consultingServiceId: notes.consulting_service_id || null,
      referralCode: notes.referral_code || null,
      paymentLinkId: notes.payment_link_id || null,
      localityMode: notes.locality_mode || null,
      pax: notes.pax ? Number(notes.pax) : null,
    })
  ) {
    throw new Error('Payment details do not match the locked quote');
  }
  if (status !== 'captured') {
    throw new Error(`Payment status: ${status}`);
  }

  const recorded = await recordVerifiedPayment({
    quoteId: quote.id,
    provider: 'curlec',
    razorpayPaymentId: params.paymentId,
    razorpayOrderId: params.orderId,
    amountSen,
    currency,
    customerEmail: quote.customer_email,
    productName: quote.title,
    paymentStatus: status,
    referralCode: quote.referral_code,
    pax: quote.pax,
    trainingTable: quote.training_table,
    trainingId: quote.training_id,
    consultingServiceId: quote.consulting_service_id,
    paymentLinkId: quote.payment_link_id,
    localityMode: quote.locality_mode,
  });

  return {
    id: params.paymentId,
    status: 'succeeded',
    amount_total: amountSen,
    currency: currency.toLowerCase(),
    customer_email: quote.customer_email,
    product_name: quote.title,
    duplicate: recorded.duplicate,
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const quoteId = String(searchParams.get('quote_id') || '').trim();
    const orderId = String(searchParams.get('razorpay_order_id') || '').trim();
    const paymentId = String(searchParams.get('razorpay_payment_id') || '').trim();
    const signature = String(searchParams.get('razorpay_signature') || '').trim();
    if (!isUuid(quoteId) || !orderId || !paymentId || !signature) {
      return NextResponse.json({ error: 'Missing Curlec confirmation details' }, { status: 400 });
    }
    const data = await confirmCurlecPayment({ quoteId, orderId, paymentId, signature });
    return NextResponse.json(data);
  } catch (error) {
    serverLogger.error('confirm-curlec GET error:', error);
    const message = error instanceof Error ? error.message : 'Failed to confirm Curlec payment';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const quoteId = String(body.quote_id || '').trim();
    const orderId = String(body.razorpay_order_id || '').trim();
    const paymentId = String(body.razorpay_payment_id || '').trim();
    const signature = String(body.razorpay_signature || '').trim();
    if (!isUuid(quoteId) || !orderId || !paymentId || !signature) {
      return NextResponse.json({ error: 'Missing Curlec confirmation details' }, { status: 400 });
    }
    const data = await confirmCurlecPayment({ quoteId, orderId, paymentId, signature });
    return NextResponse.json(data);
  } catch (error) {
    serverLogger.error('confirm-curlec POST error:', error);
    const message = error instanceof Error ? error.message : 'Failed to confirm Curlec payment';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
