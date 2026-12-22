import { NextRequest, NextResponse } from 'next/server';
import {
  createPaymentLinkRecord,
  ensurePaymentLinkSchema,
  getPaymentLinkById,
  listPaymentLinks,
  setPaymentLinkStatus,
  updatePaymentLinkRecord,
  type PaymentAmountMode,
  type PaymentLocalityMode,
  type PaymentTrainingTable,
} from '@/app/lib/db/paymentLinkRepository';
import { courseEnablesLocality, getCatalogRecordById } from '@/app/lib/db/catalogRepository';
import { ensureCalendarSchema } from '@/app/lib/db/calendarRepository';
import { parsePositiveAmount, sitePaymentLinkUrl } from '@/app/lib/payments/money';
import { getStripeClient } from '@/app/lib/payments/stripeClient';
import { denyUnlessAdmin } from '@/app/lib/auth/adminActor';
import { serverLogger } from '@/app/lib/logger';

function isTrainingTable(value: string): value is PaymentTrainingTable {
  return value === 'technical_trainings' || value === 'non_technical_trainings';
}

function isAmountMode(value: string): value is PaymentAmountMode {
  return value === 'total' || value === 'per_head';
}

function isLocalityMode(value: string): value is PaymentLocalityMode {
  return value === 'local' || value === 'international';
}

async function deactivateHostedStripeLink(stripePaymentLinkId: string | null) {
  if (!stripePaymentLinkId || !process.env.STRIPE_SECRET_KEY) return;
  try {
    const stripe = getStripeClient();
    await stripe.paymentLinks.update(stripePaymentLinkId, { active: false });
  } catch (error) {
    serverLogger.error('Failed to deactivate hosted Stripe payment link:', error);
  }
}

async function validateTraining(trainingTable: PaymentTrainingTable, trainingId: string, locality: PaymentLocalityMode) {
  const trainingLookup = await getCatalogRecordById(trainingTable, trainingId);
  const training = trainingLookup.data as {
    title?: string;
    duration_days?: number | null;
    enable_local?: boolean;
    enable_international?: boolean;
  } | null;
  if (!training?.title) {
    return { error: 'Training not found', training: null };
  }
  if (!courseEnablesLocality(training, locality)) {
    return { error: 'This course is not enabled for the selected locality', training: null };
  }
  return { error: null, training };
}

export async function GET(request: NextRequest) {
  try {
    const denied = await denyUnlessAdmin(request);
    if (denied) return denied;
    await ensurePaymentLinkSchema();
    const { searchParams } = new URL(request.url);
    const data = await listPaymentLinks({
      status: searchParams.get('status'),
      search: searchParams.get('search'),
      limit: searchParams.get('limit'),
    });
    return NextResponse.json({ data });
  } catch (error) {
    serverLogger.error('Payment links GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch payment links' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const denied = await denyUnlessAdmin(request);
    if (denied) return denied;
    await ensurePaymentLinkSchema();
    await ensureCalendarSchema();

    const body = await request.json();
    const trainingTable = String(body.training_table || '').trim();
    const trainingId = String(body.training_id || '').trim();
    const amountMode = String(body.amount_mode || '').trim();
    const localityMode = String(body.locality_mode || '').trim();
    const amount = parsePositiveAmount(body.amount_myr ?? body.amount);
    const customerName = String(body.customer_name || '').trim();
    const companyName = String(body.company_name || '').trim();
    const customerEmail = String(body.customer_email || '').trim();
    const notes = String(body.notes || '').trim();

    if (!isTrainingTable(trainingTable)) {
      return NextResponse.json(
        { error: 'training_table must be technical_trainings or non_technical_trainings' },
        { status: 400 }
      );
    }
    if (!trainingId) {
      return NextResponse.json({ error: 'training_id is required' }, { status: 400 });
    }
    if (!isAmountMode(amountMode)) {
      return NextResponse.json({ error: 'amount_mode must be total or per_head' }, { status: 400 });
    }
    if (!isLocalityMode(localityMode)) {
      return NextResponse.json({ error: 'locality_mode must be local or international' }, { status: 400 });
    }
    if (!amount) {
      return NextResponse.json({ error: 'amount must be a positive number' }, { status: 400 });
    }
    if (!customerName && !companyName) {
      return NextResponse.json(
        { error: 'Provide at least customer_name or company_name' },
        { status: 400 }
      );
    }

    const validated = await validateTraining(trainingTable, trainingId, localityMode);
    if (validated.error || !validated.training) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const durationDays =
      body.duration_days === null || body.duration_days === undefined || body.duration_days === ''
        ? validated.training.duration_days ?? null
        : Number.parseInt(String(body.duration_days), 10);

    const id = crypto.randomUUID();
    const created = await createPaymentLinkRecord({
      id,
      training_table: trainingTable,
      training_id: trainingId,
      training_title: String(validated.training.title),
      amount_mode: amountMode,
      amount_myr: amount,
      currency: localityMode === 'international' ? 'usd' : 'myr',
      duration_days: Number.isFinite(durationDays as number) ? (durationDays as number) : null,
      stripe_product_id: null,
      stripe_price_id: null,
      stripe_payment_link_id: null,
      payment_link_url: sitePaymentLinkUrl(id, request),
      customer_name: customerName || null,
      company_name: companyName || null,
      customer_email: customerEmail || null,
      notes: notes || null,
      status: true,
      locality_mode: localityMode,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    serverLogger.error('Payment links POST error:', error);
    return NextResponse.json({ error: 'Failed to create payment link' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const denied = await denyUnlessAdmin(request);
    if (denied) return denied;
    await ensurePaymentLinkSchema();
    const body = await request.json();
    const id = String(body.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 });
    }

    if (typeof body.status === 'boolean' && Object.keys(body).every((key) => key === 'id' || key === 'status')) {
      const data = await setPaymentLinkStatus(id, body.status);
      if (!data) {
        return NextResponse.json({ error: 'Payment link not found' }, { status: 404 });
      }
      return NextResponse.json({ data });
    }

    const existing = await getPaymentLinkById(id);
    if (!existing) {
      return NextResponse.json({ error: 'Payment link not found' }, { status: 404 });
    }

    const trainingTable = String(body.training_table || existing.training_table).trim();
    const trainingId = String(body.training_id || existing.training_id).trim();
    const amountMode = String(body.amount_mode || existing.amount_mode).trim();
    const localityMode = String(body.locality_mode || existing.locality_mode).trim();
    const amount =
      body.amount_myr !== undefined || body.amount !== undefined
        ? parsePositiveAmount(body.amount_myr ?? body.amount)
        : existing.amount_myr;
    const customerName =
      body.customer_name !== undefined ? String(body.customer_name || '').trim() : existing.customer_name;
    const companyName =
      body.company_name !== undefined ? String(body.company_name || '').trim() : existing.company_name;
    const customerEmail =
      body.customer_email !== undefined ? String(body.customer_email || '').trim() : existing.customer_email;
    const notes = body.notes !== undefined ? String(body.notes || '').trim() : existing.notes;
    const status = typeof body.status === 'boolean' ? body.status : existing.status;

    if (!isTrainingTable(trainingTable) || !isAmountMode(amountMode) || !isLocalityMode(localityMode) || !amount) {
      return NextResponse.json({ error: 'Invalid payment link update' }, { status: 400 });
    }
    if (!customerName && !companyName) {
      return NextResponse.json(
        { error: 'Provide at least customer_name or company_name' },
        { status: 400 }
      );
    }

    const validated = await validateTraining(trainingTable, trainingId, localityMode);
    if (validated.error || !validated.training) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const hosted = Boolean(existing.stripe_payment_link_id);
    if (hosted) {
      await deactivateHostedStripeLink(existing.stripe_payment_link_id);
    }

    const durationDays =
      body.duration_days === undefined
        ? existing.duration_days ?? validated.training.duration_days ?? null
        : body.duration_days === null || body.duration_days === ''
          ? validated.training.duration_days ?? null
          : Number.parseInt(String(body.duration_days), 10);

    const data = await updatePaymentLinkRecord(id, {
      training_table: trainingTable,
      training_id: trainingId,
      training_title: String(validated.training.title),
      amount_mode: amountMode,
      amount_myr: amount,
      currency: localityMode === 'international' ? 'usd' : 'myr',
      duration_days: Number.isFinite(durationDays as number) ? (durationDays as number) : null,
      customer_name: customerName || null,
      company_name: companyName || null,
      customer_email: customerEmail || null,
      notes: notes || null,
      status,
      locality_mode: localityMode,
      payment_link_url: hosted || existing.payment_link_url.includes('buy.stripe.com')
        ? sitePaymentLinkUrl(id, request)
        : existing.payment_link_url,
      stripe_product_id: hosted ? null : existing.stripe_product_id,
      stripe_price_id: hosted ? null : existing.stripe_price_id,
      stripe_payment_link_id: hosted ? null : existing.stripe_payment_link_id,
    });

    return NextResponse.json({ data });
  } catch (error) {
    serverLogger.error('Payment links PATCH error:', error);
    return NextResponse.json({ error: 'Failed to update payment link' }, { status: 500 });
  }
}
