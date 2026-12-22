import { runNeonQuery } from '@/app/lib/db/neon';

export type ReferralPartnerStatus = 'pending' | 'approved' | 'rejected' | 'inactive';

export type IntlCurrency = 'usd' | 'myr';

export interface ReferralPartnerRecord {
  id: string;
  company_name: string;
  slug: string;
  referral_code: string;
  contact_name: string;
  email: string;
  phone: string | null;
  website: string | null;
  notes: string | null;
  status: ReferralPartnerStatus;
  enable_local_links: boolean;
  enable_international_links: boolean;
  intl_duration_days: number;
  intl_price: number | null;
  intl_currency: IntlCurrency;
  created_at: string;
  updated_at: string;
}

export type ReferralPartnerCreateInput = {
  company_name: string;
  contact_name: string;
  email: string;
  phone?: string | null;
  website?: string | null;
  notes?: string | null;
  slug?: string;
  referral_code?: string;
  status?: ReferralPartnerStatus;
  enable_local_links?: boolean;
  enable_international_links?: boolean;
  intl_duration_days?: number;
  intl_price?: number | null;
  intl_currency?: IntlCurrency;
};

let referralSchemaReady = false;

export function slugifyCompany(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 80) || `partner-${Date.now()}`
  );
}

export function generateReferralCode(companyName: string): string {
  const base = companyName
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${base || 'REF'}${suffix}`.slice(0, 12);
}

export function normalizeIntlCurrency(_value?: unknown): IntlCurrency {
  return 'usd';
}

export async function ensureReferralSchema() {
  if (referralSchemaReady) return;

  await runNeonQuery('CREATE EXTENSION IF NOT EXISTS pgcrypto');
  await runNeonQuery(`
    CREATE TABLE IF NOT EXISTS referral_partners (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      company_name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      referral_code TEXT NOT NULL UNIQUE,
      contact_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      website TEXT,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected', 'inactive')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await runNeonQuery(`
    ALTER TABLE referral_partners
      ADD COLUMN IF NOT EXISTS enable_local_links BOOLEAN NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS enable_international_links BOOLEAN NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS intl_duration_days INTEGER NOT NULL DEFAULT 5,
      ADD COLUMN IF NOT EXISTS intl_price NUMERIC,
      ADD COLUMN IF NOT EXISTS intl_currency TEXT NOT NULL DEFAULT 'usd'
  `);
  await runNeonQuery(`
    CREATE INDEX IF NOT EXISTS idx_referral_partners_status_created
      ON referral_partners (status, created_at DESC)
  `);
  await runNeonQuery(`
    CREATE INDEX IF NOT EXISTS idx_referral_partners_code
      ON referral_partners (referral_code)
  `);
  await runNeonQuery(`
    UPDATE referral_partners
    SET intl_currency = 'usd'
    WHERE intl_currency IS DISTINCT FROM 'usd'
  `);

  referralSchemaReady = true;
}

function mapPartnerRow(row: ReferralPartnerRecord): ReferralPartnerRecord {
  return {
    ...row,
    enable_local_links: Boolean(row.enable_local_links),
    enable_international_links: Boolean(row.enable_international_links),
    intl_duration_days: Number(row.intl_duration_days) || 5,
    intl_price:
      row.intl_price == null || row.intl_price === ('' as unknown)
        ? null
        : Number(row.intl_price),
    intl_currency: normalizeIntlCurrency(row.intl_currency),
  };
}

async function ensureUniqueSlug(baseSlug: string, excludeId?: string): Promise<string> {
  let candidate = baseSlug;
  let attempt = 0;

  while (attempt < 50) {
    const values: unknown[] = [candidate];
    let sql = 'SELECT id FROM referral_partners WHERE slug = $1';
    if (excludeId) {
      values.push(excludeId);
      sql += ` AND id <> $${values.length}`;
    }
    sql += ' LIMIT 1';
    const existing = await runNeonQuery<{ id: string }>(sql, values);
    if (!existing.rows[0]) return candidate;
    attempt += 1;
    candidate = `${baseSlug}-${attempt + 1}`;
  }

  return `${baseSlug}-${Date.now()}`;
}

async function ensureUniqueReferralCode(baseCode: string, excludeId?: string): Promise<string> {
  let candidate = baseCode;
  let attempt = 0;

  while (attempt < 50) {
    const values: unknown[] = [candidate];
    let sql = 'SELECT id FROM referral_partners WHERE referral_code = $1';
    if (excludeId) {
      values.push(excludeId);
      sql += ` AND id <> $${values.length}`;
    }
    sql += ' LIMIT 1';
    const existing = await runNeonQuery<{ id: string }>(sql, values);
    if (!existing.rows[0]) return candidate;
    attempt += 1;
    candidate = `${baseCode.slice(0, 8)}${attempt}${Math.random().toString(36).slice(2, 4).toUpperCase()}`.slice(0, 12);
  }

  return `REF${Date.now().toString(36).toUpperCase()}`.slice(0, 12);
}

export async function createReferralPartner(input: ReferralPartnerCreateInput) {
  await ensureReferralSchema();

  const companyName = input.company_name.trim();
  const slug = await ensureUniqueSlug(slugifyCompany(input.slug || companyName));
  const referralCode = await ensureUniqueReferralCode(
    (input.referral_code || generateReferralCode(companyName)).toUpperCase()
  );

  const enableLocal = input.enable_local_links ?? false;
  const enableIntl = input.enable_international_links ?? true;
  const durationDays = Math.min(10, Math.max(3, Number(input.intl_duration_days) || 5));
  const intlCurrency = normalizeIntlCurrency(input.intl_currency);
  const intlPrice =
    input.intl_price == null || Number.isNaN(Number(input.intl_price))
      ? null
      : Number(input.intl_price);

  const result = await runNeonQuery<ReferralPartnerRecord>(
    `
    INSERT INTO referral_partners (
      company_name, slug, referral_code, contact_name, email, phone, website, notes, status,
      enable_local_links, enable_international_links, intl_duration_days, intl_price, intl_currency
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
    RETURNING *
    `,
    [
      companyName,
      slug,
      referralCode,
      input.contact_name.trim(),
      input.email.trim().toLowerCase(),
      input.phone?.trim() || null,
      input.website?.trim() || null,
      input.notes?.trim() || null,
      input.status || 'pending',
      enableLocal,
      enableIntl,
      durationDays,
      intlPrice,
      intlCurrency,
    ]
  );

  return mapPartnerRow(result.rows[0]);
}

export async function listReferralPartners(params: {
  status?: string | null;
  search?: string | null;
  limit?: string | null;
}) {
  await ensureReferralSchema();

  const values: unknown[] = [];
  const where: string[] = [];
  let sql = 'SELECT * FROM referral_partners';

  if (params.status) {
    values.push(params.status);
    where.push(`status = $${values.length}`);
  }

  if (params.search) {
    values.push(`%${params.search}%`);
    where.push(
      `(company_name ILIKE $${values.length} OR contact_name ILIKE $${values.length} OR email ILIKE $${values.length} OR referral_code ILIKE $${values.length} OR slug ILIKE $${values.length})`
    );
  }

  if (where.length > 0) {
    sql += ` WHERE ${where.join(' AND ')}`;
  }

  sql += ' ORDER BY created_at DESC';

  if (params.limit) {
    const parsedLimit = Number.parseInt(params.limit, 10);
    if (!Number.isNaN(parsedLimit)) {
      values.push(parsedLimit);
      sql += ` LIMIT $${values.length}`;
    }
  }

  const result = await runNeonQuery<ReferralPartnerRecord>(sql, values);
  return result.rows.map(mapPartnerRow);
}

export async function getReferralPartnerBySlug(slug: string) {
  await ensureReferralSchema();
  const result = await runNeonQuery<ReferralPartnerRecord>(
    `SELECT * FROM referral_partners WHERE slug = $1 LIMIT 1`,
    [slug]
  );
  return result.rows[0] ? mapPartnerRow(result.rows[0]) : null;
}

export async function getReferralPartnerByCode(code: string) {
  await ensureReferralSchema();
  const result = await runNeonQuery<ReferralPartnerRecord>(
    `SELECT * FROM referral_partners WHERE UPPER(referral_code) = UPPER($1) LIMIT 1`,
    [code]
  );
  return result.rows[0] ? mapPartnerRow(result.rows[0]) : null;
}

export async function getReferralPartnerById(id: string) {
  await ensureReferralSchema();
  const result = await runNeonQuery<ReferralPartnerRecord>(
    `SELECT * FROM referral_partners WHERE id = $1 LIMIT 1`,
    [id]
  );
  return result.rows[0] ? mapPartnerRow(result.rows[0]) : null;
}

export async function updateReferralPartner(
  id: string,
  patch: Partial<{
    company_name: string;
    slug: string;
    referral_code: string;
    contact_name: string;
    email: string;
    phone: string | null;
    website: string | null;
    notes: string | null;
    status: ReferralPartnerStatus;
    enable_local_links: boolean;
    enable_international_links: boolean;
    intl_duration_days: number;
    intl_price: number | null;
    intl_currency: IntlCurrency;
  }>
) {
  await ensureReferralSchema();

  const existing = await getReferralPartnerById(id);
  if (!existing) return null;

  let nextSlug = existing.slug;
  if (patch.slug !== undefined) {
    nextSlug = await ensureUniqueSlug(slugifyCompany(patch.slug), id);
  }

  let nextCode = existing.referral_code;
  if (patch.referral_code !== undefined) {
    nextCode = await ensureUniqueReferralCode(patch.referral_code.toUpperCase(), id);
  }

  const nextEnableLocal =
    patch.enable_local_links !== undefined ? Boolean(patch.enable_local_links) : existing.enable_local_links;
  const nextEnableIntl =
    patch.enable_international_links !== undefined
      ? Boolean(patch.enable_international_links)
      : existing.enable_international_links;

  if (!nextEnableLocal && !nextEnableIntl) {
    throw new Error('At least one of local or international links must be enabled');
  }

  const nextDuration =
    patch.intl_duration_days !== undefined
      ? Math.min(10, Math.max(3, Number(patch.intl_duration_days) || 5))
      : existing.intl_duration_days;

  const nextCurrency =
    patch.intl_currency !== undefined
      ? normalizeIntlCurrency(patch.intl_currency)
      : existing.intl_currency;

  const nextPrice =
    patch.intl_price !== undefined
      ? patch.intl_price == null || Number.isNaN(Number(patch.intl_price))
        ? null
        : Number(patch.intl_price)
      : existing.intl_price;

  const result = await runNeonQuery<ReferralPartnerRecord>(
    `
    UPDATE referral_partners SET
      company_name = COALESCE($1, company_name),
      slug = $2,
      referral_code = $3,
      contact_name = COALESCE($4, contact_name),
      email = COALESCE($5, email),
      phone = CASE WHEN $6::boolean THEN $7 ELSE phone END,
      website = CASE WHEN $8::boolean THEN $9 ELSE website END,
      notes = CASE WHEN $10::boolean THEN $11 ELSE notes END,
      status = COALESCE($12, status),
      enable_local_links = $13,
      enable_international_links = $14,
      intl_duration_days = $15,
      intl_price = $16,
      intl_currency = $17,
      updated_at = NOW()
    WHERE id = $18
    RETURNING *
    `,
    [
      patch.company_name?.trim() ?? null,
      nextSlug,
      nextCode,
      patch.contact_name?.trim() ?? null,
      patch.email?.trim().toLowerCase() ?? null,
      patch.phone !== undefined,
      patch.phone === undefined ? null : patch.phone?.trim() || null,
      patch.website !== undefined,
      patch.website === undefined ? null : patch.website?.trim() || null,
      patch.notes !== undefined,
      patch.notes === undefined ? null : patch.notes?.trim() || null,
      patch.status ?? null,
      nextEnableLocal,
      nextEnableIntl,
      nextDuration,
      nextPrice,
      nextCurrency,
      id,
    ]
  );

  return result.rows[0] ? mapPartnerRow(result.rows[0]) : null;
}

export async function getReferralPartnerCounts() {
  await ensureReferralSchema();
  const result = await runNeonQuery<{ status: string; count: string }>(
    `SELECT status, COUNT(*)::text AS count FROM referral_partners GROUP BY status`
  );

  const counts = {
    pending: 0,
    approved: 0,
    rejected: 0,
    inactive: 0,
    total: 0,
  };

  for (const row of result.rows) {
    const n = Number.parseInt(row.count, 10) || 0;
    counts.total += n;
    if (row.status in counts) {
      counts[row.status as keyof typeof counts] = n;
    }
  }

  return counts;
}
