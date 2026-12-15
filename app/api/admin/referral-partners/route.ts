import { NextRequest, NextResponse } from 'next/server';
import {
  createReferralPartner,
  ensureReferralSchema,
  getReferralPartnerCounts,
  listReferralPartners,
  updateReferralPartner,
  type ReferralPartnerStatus,
} from '@/app/lib/db/referralRepository';
import { serverLogger } from '@/app/lib/logger';

const VALID_STATUSES = new Set<ReferralPartnerStatus>([
  'pending',
  'approved',
  'rejected',
  'inactive',
]);

export async function GET(request: NextRequest) {
  try {
    await ensureReferralSchema();
    const { searchParams } = new URL(request.url);
    const [data, counts] = await Promise.all([
      listReferralPartners({
        status: searchParams.get('status'),
        search: searchParams.get('search'),
        limit: searchParams.get('limit'),
      }),
      getReferralPartnerCounts(),
    ]);

    return NextResponse.json({ data, counts });
  } catch (error) {
    serverLogger.error('Admin referral partners GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch referral partners' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureReferralSchema();
    const body = await request.json();

    const companyName = String(body.company_name || '').trim();
    const contactName = String(body.contact_name || '').trim();
    const email = String(body.email || '').trim();
    const phone = String(body.phone || '').trim();
    const website = String(body.website || '').trim();
    const notes = String(body.notes || '').trim();
    const slug = String(body.slug || '').trim();
    const referralCode = String(body.referral_code || '').trim();
    const status =
      typeof body.status === 'string' && VALID_STATUSES.has(body.status as ReferralPartnerStatus)
        ? (body.status as ReferralPartnerStatus)
        : 'approved';

    if (!companyName || !contactName || !email) {
      return NextResponse.json(
        { error: 'company_name, contact_name, and email are required' },
        { status: 400 }
      );
    }

    const data = await createReferralPartner({
      company_name: companyName,
      contact_name: contactName,
      email,
      phone: phone || null,
      website: website || null,
      notes: notes || null,
      slug: slug || undefined,
      referral_code: referralCode || undefined,
      status,
    });

    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    serverLogger.error('Admin referral partners POST error:', error);
    return NextResponse.json({ error: 'Failed to create referral partner' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await ensureReferralSchema();
    const body = await request.json();
    const id = String(body.id || '').trim();

    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 });
    }

    const status =
      typeof body.status === 'string' && VALID_STATUSES.has(body.status as ReferralPartnerStatus)
        ? (body.status as ReferralPartnerStatus)
        : undefined;

    const data = await updateReferralPartner(id, {
      company_name: body.company_name,
      slug: body.slug,
      referral_code: body.referral_code,
      contact_name: body.contact_name,
      email: body.email,
      phone: body.phone,
      website: body.website,
      notes: body.notes,
      status,
    });

    if (!data) {
      return NextResponse.json({ error: 'Referral partner not found' }, { status: 404 });
    }

    return NextResponse.json({ data });
  } catch (error) {
    serverLogger.error('Admin referral partners PATCH error:', error);
    return NextResponse.json({ error: 'Failed to update referral partner' }, { status: 500 });
  }
}
