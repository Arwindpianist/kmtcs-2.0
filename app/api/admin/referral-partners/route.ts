import { NextRequest, NextResponse } from 'next/server';
import {
  createReferralPartner,
  ensureReferralSchema,
  getReferralPartnerCounts,
  listReferralPartners,
  normalizeIntlCurrency,
  updateReferralPartner,
  type ReferralPartnerStatus,
} from '@/app/lib/db/referralRepository';
import { denyUnlessAdmin } from '@/app/lib/auth/adminActor';
import { serverLogger } from '@/app/lib/logger';

const VALID_STATUSES = new Set<ReferralPartnerStatus>([
  'pending',
  'approved',
  'rejected',
  'inactive',
]);

function parseOptionalBoolean(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return undefined;
}

function parseOptionalPrice(value: unknown): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export async function GET(request: NextRequest) {
  try {
    const denied = await denyUnlessAdmin(request);
    if (denied) return denied;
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
    const denied = await denyUnlessAdmin(request);
    if (denied) return denied;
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
      enable_local_links: parseOptionalBoolean(body.enable_local_links) ?? false,
      enable_international_links: parseOptionalBoolean(body.enable_international_links) ?? true,
      intl_duration_days: body.intl_duration_days,
      intl_price: parseOptionalPrice(body.intl_price) ?? null,
      intl_currency: normalizeIntlCurrency(body.intl_currency),
    });

    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    serverLogger.error('Admin referral partners POST error:', error);
    const message = error instanceof Error ? error.message : 'Failed to create referral partner';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const denied = await denyUnlessAdmin(request);
    if (denied) return denied;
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
      enable_local_links: parseOptionalBoolean(body.enable_local_links),
      enable_international_links: parseOptionalBoolean(body.enable_international_links),
      intl_duration_days:
        body.intl_duration_days !== undefined ? Number(body.intl_duration_days) : undefined,
      intl_price: parseOptionalPrice(body.intl_price),
      intl_currency:
        body.intl_currency !== undefined ? normalizeIntlCurrency(body.intl_currency) : undefined,
    });

    if (!data) {
      return NextResponse.json({ error: 'Referral partner not found' }, { status: 404 });
    }

    return NextResponse.json({ data });
  } catch (error) {
    serverLogger.error('Admin referral partners PATCH error:', error);
    const message = error instanceof Error ? error.message : 'Failed to update referral partner';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
