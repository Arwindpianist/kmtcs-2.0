import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getStripeClient } from '@/app/lib/payments/stripeClient';
import { recordVerifiedPayment } from '@/app/lib/payments/record';
import { serverLogger } from '@/app/lib/logger';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get('session_id');

  if (!sessionId) {
    return NextResponse.json({ error: 'Session ID is required' }, { status: 400 });
  }

  try {
    const stripe = getStripeClient();
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['line_items.data.price.product'],
    });

    if (session.payment_status === 'paid') {
      const lineItem = session.line_items?.data[0];
      const productName = (lineItem?.price?.product as Stripe.Product)?.name || 'Unknown Product';
      const referralCode = session.metadata?.referral_code || null;
      const quoteId = session.metadata?.quote_id || null;

      try {
        const consulting = session.metadata?.serviceType === 'consulting';
        await recordVerifiedPayment({
          quoteId,
          provider: 'stripe',
          stripeSessionId: session.id,
          stripePaymentIntentId:
            typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id || null,
          amountSen: session.amount_total || 0,
          currency: session.currency || 'myr',
          customerEmail: session.customer_details?.email ?? null,
          productName,
          paymentStatus: session.payment_status,
          referralCode,
          trainingTable: consulting ? null : session.metadata?.training_table || null,
          trainingId: consulting ? null : session.metadata?.training_id || null,
          consultingServiceId: consulting
            ? session.metadata?.consulting_service_id || session.metadata?.serviceId || null
            : session.metadata?.consulting_service_id || null,
          paymentLinkId: session.metadata?.payment_link_id || null,
          localityMode: session.metadata?.locality_mode || null,
          pax: session.metadata?.pax ? Number(session.metadata.pax) : null,
        });
      } catch (dbError) {
        serverLogger.error('Error saving payment to Neon:', dbError);
        if (quoteId) {
          const message = dbError instanceof Error ? dbError.message : 'Failed to record payment';
          return NextResponse.json({ error: message }, { status: 400 });
        }
      }
    }

    return NextResponse.json({
      id: session.id,
      amount_total: session.amount_total,
      currency: session.currency,
      customer_details: session.customer_details,
      payment_status: session.payment_status,
      metadata: session.metadata,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch payment details';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
