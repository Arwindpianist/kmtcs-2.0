import { NextRequest, NextResponse } from 'next/server';
import { sendFormNotification } from '@/app/lib/emailService';
import { runNeonQuery } from '@/app/lib/db/neon';
import {
  contactWritableColumns,
  ensureContactSubmissionSchema,
  type ContactSubmissionType,
} from '@/app/lib/db/contactRepository';
import { getReferralPartnerByCode } from '@/app/lib/db/referralRepository';
import { coerceLocalityModeForPartner, resolveLocalityMode } from '@/app/lib/trainingPresentation';
import { denyUnlessAdmin } from '@/app/lib/auth/adminActor';
import { serverLogger } from '@/app/lib/logger';

type ContactSubmissionRecord = Record<string, unknown>;

const VALID_SUBMISSION_TYPES = new Set<ContactSubmissionType>([
  'general',
  'training_enquiry',
  'referral_application',
  'proforma_request',
  'payment',
  'custom_training',
]);

function sanitizeContactPayload(payload: ContactSubmissionRecord) {
  return Object.fromEntries(
    Object.entries(payload).filter(([key, value]) => contactWritableColumns.has(key) && value !== undefined)
  );
}

function formTypeLabel(submissionType: unknown) {
  if (submissionType === 'referral_application') return 'Referral Partner Application';
  if (submissionType === 'training_enquiry') return 'Training Enquiry';
  if (submissionType === 'proforma_request') return 'Proforma Invoice Request';
  if (submissionType === 'custom_training') return 'Custom Training Request';
  if (submissionType === 'payment') return 'Payment Lead';
  return 'Contact Form';
}

function needsHrFields(submissionType: string, requireHr: unknown) {
  if (requireHr === true) return true;
  return submissionType === 'proforma_request' || submissionType === 'custom_training';
}

export async function GET(request: NextRequest) {
  try {
    const denied = await denyUnlessAdmin(request);
    if (denied) return denied;
    await ensureContactSubmissionSchema();
    const result = await runNeonQuery<ContactSubmissionRecord>(
      'SELECT * FROM contact_submissions ORDER BY created_at DESC'
    );
    return NextResponse.json({ data: result.rows || [] });
  } catch (error) {
    serverLogger.error('Contact submissions GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureContactSubmissionSchema();
    const body = await request.json();

    const referralCode =
      typeof body.referral_code === 'string' && body.referral_code.trim()
        ? body.referral_code.trim().toUpperCase()
        : null;

    let referralPartnerId =
      typeof body.referral_partner_id === 'string' && body.referral_partner_id.trim()
        ? body.referral_partner_id.trim()
        : null;

    const partner = referralCode ? await getReferralPartnerByCode(referralCode) : null;
    if (partner && partner.status === 'approved' && !referralPartnerId) {
      referralPartnerId = partner.id;
    }

    const singleModePartner =
      partner?.status === 'approved' &&
      Boolean(partner.enable_local_links) !== Boolean(partner.enable_international_links);
    const localityMode = singleModePartner
      ? coerceLocalityModeForPartner(
          resolveLocalityMode(typeof body.locality_mode === 'string' ? body.locality_mode : null),
          partner
        )
      : body.locality_mode || null;

    const submissionType = VALID_SUBMISSION_TYPES.has(body.submission_type)
      ? (body.submission_type as ContactSubmissionType)
      : 'general';

    if (needsHrFields(submissionType, body.require_hr)) {
      const hrName = String(body.hr_name || '').trim();
      const hrContact = String(body.hr_email || body.hr_phone || body.hr_contact || '').trim();
      if (!hrName || !hrContact) {
        return NextResponse.json(
          { error: 'HR name and HR contact are required for this request type' },
          { status: 400 }
        );
      }
    }

    const commissionStatus =
      referralCode
        ? body.commission_status === 'commission_ready'
          ? 'commission_ready'
          : 'commission_pending'
        : body.commission_status || null;

    const paxRaw = Number.parseInt(String(body.pax ?? '1'), 10);
    const pax = Number.isFinite(paxRaw) && paxRaw > 0 ? paxRaw : 1;

    const payload = sanitizeContactPayload({
      ...body,
      submission_type: submissionType,
      referral_code: referralCode,
      referral_partner_id: referralPartnerId,
      commission_status: commissionStatus,
      pax,
      hr_name: body.hr_name?.trim?.() || body.hr_name || null,
      hr_email: body.hr_email?.trim?.() || body.hr_email || null,
      hr_phone: body.hr_phone?.trim?.() || body.hr_phone || null,
      country: body.country?.trim?.() || body.country || null,
      nationality: body.nationality?.trim?.() || body.nationality || null,
      locality_mode: localityMode,
    });

    const entries = Object.entries(payload);
    if (entries.length === 0) {
      return NextResponse.json({ error: 'No valid contact submission fields provided' }, { status: 400 });
    }

    const columns = entries.map(([key]) => `"${key}"`).join(', ');
    const placeholders = entries.map((_, index) => `$${index + 1}`).join(', ');
    const values = entries.map(([, value]) => value);

    const result = await runNeonQuery<ContactSubmissionRecord>(
      `INSERT INTO contact_submissions (${columns}) VALUES (${placeholders}) RETURNING *`,
      values
    );

    await sendFormNotification({
      name: body.name,
      email: body.email,
      phone: body.phone,
      company: body.company,
      message: body.message,
      formType: formTypeLabel(submissionType),
      serviceTitle: body.training_title || undefined,
    });

    return NextResponse.json({ data: result.rows[0] ?? null });
  } catch (error) {
    serverLogger.error('Contact submissions POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const denied = await denyUnlessAdmin(request);
    if (denied) return denied;
    await ensureContactSubmissionSchema();
    const body = await request.json();
    const { id, ...updateData } = body;

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    const payload = sanitizeContactPayload(updateData);
    const entries = Object.entries(payload);
    if (entries.length === 0) {
      return NextResponse.json({ error: 'No valid contact submission fields provided' }, { status: 400 });
    }

    const setClause = entries.map(([key], index) => `"${key}" = $${index + 1}`).join(', ');
    const values = entries.map(([, value]) => value);
    values.push(id);

    const result = await runNeonQuery<ContactSubmissionRecord>(
      `UPDATE contact_submissions SET ${setClause} WHERE id = $${values.length} RETURNING *`,
      values
    );

    return NextResponse.json({ data: result.rows[0] ?? null });
  } catch (error) {
    serverLogger.error('Contact submissions PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const denied = await denyUnlessAdmin(request);
    if (denied) return denied;
    await ensureContactSubmissionSchema();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    await runNeonQuery('DELETE FROM contact_submissions WHERE id = $1', [id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    serverLogger.error('Contact submissions DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
