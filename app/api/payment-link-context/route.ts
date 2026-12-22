import { NextRequest, NextResponse } from 'next/server';
import { getPaymentLinkById } from '@/app/lib/db/paymentLinkRepository';
import { courseEnablesLocality, getCatalogRecordById } from '@/app/lib/db/catalogRepository';
import { isUuid } from '@/app/lib/payments/money';
import { serverLogger } from '@/app/lib/logger';

export async function GET(request: NextRequest) {
  try {
    const id = String(new URL(request.url).searchParams.get('payment_link_id') || '').trim();
    if (!isUuid(id)) {
      return NextResponse.json({ error: 'A valid payment link id is required' }, { status: 400 });
    }

    const link = await getPaymentLinkById(id);
    if (!link) {
      return NextResponse.json({ error: 'Payment link not found' }, { status: 404 });
    }
    if (!link.status) {
      return NextResponse.json({ error: 'This payment link is inactive' }, { status: 400 });
    }

    const training = await getCatalogRecordById(link.training_table, link.training_id);
    if (!training.data || !courseEnablesLocality(training.data as { enable_local?: boolean; enable_international?: boolean }, link.locality_mode)) {
      return NextResponse.json(
        { error: 'This course is not available for the payment link locality' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      paymentLinkId: link.id,
      title: link.training_title,
      trainingTable: link.training_table,
      trainingId: link.training_id,
      amountMode: link.amount_mode,
      unitAmount: Number(link.amount_myr),
      displayCurrency: link.locality_mode === 'international' ? 'usd' : 'myr',
      localityMode: link.locality_mode,
      durationDays: link.duration_days,
      customerName: link.customer_name,
      customerEmail: link.customer_email,
      companyName: link.company_name,
      canPayNow: true,
    });
  } catch (error) {
    serverLogger.error('payment-link-context error:', error);
    return NextResponse.json({ error: 'Failed to load payment link' }, { status: 500 });
  }
}
