import { NextRequest, NextResponse } from 'next/server';
import { sendFormNotification } from '@/app/lib/emailService';
import { runNeonQuery } from '@/app/lib/db/neon';
import {
  contactWritableColumns,
  ensureContactSubmissionSchema,
} from '@/app/lib/db/contactRepository';
import { getReferralPartnerByCode } from '@/app/lib/db/referralRepository';
import { serverLogger } from '@/app/lib/logger';

type ContactSubmissionRecord = Record<string, unknown>;

function sanitizeContactPayload(payload: ContactSubmissionRecord) {
  return Object.fromEntries(
    Object.entries(payload).filter(([key, value]) => contactWritableColumns.has(key) && value !== undefined)
  );
}

function formTypeLabel(submissionType: unknown) {
  if (submissionType === 'referral_application') return 'Referral Partner Application';
  if (submissionType === 'training_enquiry') return 'Training Enquiry';
  return 'Contact Form';
}

export async function GET() {
  try {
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

    if (referralCode && !referralPartnerId) {
      const partner = await getReferralPartnerByCode(referralCode);
      if (partner && partner.status === 'approved') {
        referralPartnerId = partner.id;
      }
    }

    const submissionType =
      body.submission_type === 'training_enquiry' || body.submission_type === 'referral_application'
        ? body.submission_type
        : 'general';

    const payload = sanitizeContactPayload({
      ...body,
      submission_type: submissionType,
      referral_code: referralCode,
      referral_partner_id: referralPartnerId,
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
