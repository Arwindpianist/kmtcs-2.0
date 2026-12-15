import { NextRequest, NextResponse } from 'next/server';
import { sendFormNotification } from '@/app/lib/emailService';
import {
  createReferralPartner,
  ensureReferralSchema,
} from '@/app/lib/db/referralRepository';
import {
  ensureContactSubmissionSchema,
  contactWritableColumns,
} from '@/app/lib/db/contactRepository';
import { runNeonQuery } from '@/app/lib/db/neon';
import { serverLogger } from '@/app/lib/logger';

export async function POST(request: NextRequest) {
  try {
    await ensureReferralSchema();
    await ensureContactSubmissionSchema();

    const body = await request.json();
    const companyName = String(body.company_name || '').trim();
    const contactName = String(body.contact_name || '').trim();
    const email = String(body.email || '').trim();
    const phone = String(body.phone || '').trim();
    const website = String(body.website || '').trim();
    const notes = String(body.notes || body.message || '').trim();

    if (!companyName || !contactName || !email) {
      return NextResponse.json(
        { error: 'company_name, contact_name, and email are required' },
        { status: 400 }
      );
    }

    const partner = await createReferralPartner({
      company_name: companyName,
      contact_name: contactName,
      email,
      phone: phone || null,
      website: website || null,
      notes: notes || null,
      status: 'pending',
    });

    const contactPayload: Record<string, unknown> = {
      name: contactName,
      email,
      phone: phone || null,
      company: companyName,
      message:
        notes ||
        `Referral partner application from ${companyName}. Website: ${website || 'N/A'}`,
      status: 'new',
      submission_type: 'referral_application',
      referral_code: partner.referral_code,
      referral_partner_id: partner.id,
    };

    const entries = Object.entries(contactPayload).filter(
      ([key, value]) => contactWritableColumns.has(key) && value !== undefined
    );
    const columns = entries.map(([key]) => `"${key}"`).join(', ');
    const placeholders = entries.map((_, index) => `$${index + 1}`).join(', ');
    const values = entries.map(([, value]) => value);

    await runNeonQuery(
      `INSERT INTO contact_submissions (${columns}) VALUES (${placeholders}) RETURNING *`,
      values
    );

    await sendFormNotification({
      name: contactName,
      email,
      phone: phone || undefined,
      company: companyName,
      message: contactPayload.message as string,
      formType: 'Referral Partner Application',
    });

    return NextResponse.json(
      {
        data: {
          id: partner.id,
          company_name: partner.company_name,
          status: partner.status,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    serverLogger.error('Referral partners POST error:', error);
    return NextResponse.json({ error: 'Failed to submit referral application' }, { status: 500 });
  }
}
