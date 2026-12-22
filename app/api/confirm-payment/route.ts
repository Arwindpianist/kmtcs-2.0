import { NextRequest, NextResponse } from 'next/server';
import { getStripeClient } from '@/app/lib/payments/stripeClient';
import { recordVerifiedPayment } from '@/app/lib/payments/record';
import { getQuoteById, quoteMatchesPaymentContext } from '@/app/lib/payments/quotes';
import { serverLogger } from '@/app/lib/logger';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const paymentIntentId = searchParams.get('payment_intent');

  if (!paymentIntentId) {
    return NextResponse.json({ error: 'payment_intent is required' }, { status: 400 });
  }

  try {
    const stripe = getStripeClient();
    const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
    const metadata = intent.metadata || {};
    const quoteId = metadata.quote_id || searchParams.get('quote_id');

    if (intent.status === 'succeeded') {
      try {
        if (quoteId) {
          const quote = await getQuoteById(quoteId);
          if (!quote) {
            return NextResponse.json({ error: 'Payment quote not found' }, { status: 400 });
          }
          if (
            !quoteMatchesPaymentContext(quote, {
              trainingTable: metadata.training_table || null,
              trainingId: metadata.training_id || null,
              consultingServiceId: metadata.consulting_service_id || null,
              referralCode: metadata.referral_code || null,
              paymentLinkId: metadata.payment_link_id || null,
              localityMode: metadata.locality_mode || null,
              pax: metadata.pax ? Number(metadata.pax) : null,
            })
          ) {
            return NextResponse.json({ error: 'Payment does not match the checkout quote' }, { status: 400 });
          }
        }

        await recordVerifiedPayment({
          quoteId: quoteId || null,
          provider: 'stripe',
          stripeSessionId: `pi:${intent.id}`,
          stripePaymentIntentId: intent.id,
          amountSen: intent.amount,
          currency: intent.currency,
          customerEmail: metadata.customer_email || intent.receipt_email || null,
          productName: metadata.title || 'Training payment',
          paymentStatus: intent.status,
          referralCode: metadata.referral_code || null,
          referralPartnerId: metadata.referral_partner_id || null,
          pax: metadata.pax ? Number(metadata.pax) : quoteId ? null : 1,
          trainingTable: metadata.training_table || null,
          trainingId: metadata.training_id || null,
          consultingServiceId: metadata.consulting_service_id || null,
          paymentLinkId: metadata.payment_link_id || null,
          localityMode: metadata.locality_mode || null,
        });
      } catch (dbError) {
        serverLogger.error('Error saving payment intent to Neon:', dbError);
        const message = dbError instanceof Error ? dbError.message : 'Failed to record payment';
        if (quoteId) {
          return NextResponse.json({ error: message }, { status: 400 });
        }
      }
    }

    return NextResponse.json({
      id: intent.id,
      status: intent.status,
      amount_total: intent.amount,
      currency: intent.currency,
      customer_email: metadata.customer_email || intent.receipt_email || null,
      product_name: metadata.title || null,
      metadata,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to confirm payment';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
