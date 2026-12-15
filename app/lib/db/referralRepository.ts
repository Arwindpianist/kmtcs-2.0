import { runNeonQuery } from '@/app/lib/db/neon';

export type ReferralPartnerStatus = 'pending' | 'approved' | 'rejected' | 'inactive';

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
    CREATE INDEX IF NOT EXISTS idx_referral_partners_status_created
      ON referral_partners (status, created_at DESC)
  `);
  await runNeonQuery(`
    CREATE INDEX IF NOT EXISTS idx_referral_partners_code
      ON referral_partners (referral_code)
  `);

  referralSchemaReady = true;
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

  const result = await runNeonQuery<ReferralPartnerRecord>(
    `
    INSERT INTO referral_partners (
      company_name, slug, referral_code, contact_name, email, phone, website, notes, status
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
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
    ]
  );

  return result.rows[0];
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
  return result.rows;
}

export async function getReferralPartnerBySlug(slug: string) {
  await ensureReferralSchema();
  const result = await runNeonQuery<ReferralPartnerRecord>(
    `SELECT * FROM referral_partners WHERE slug = $1 LIMIT 1`,
    [slug]
  );
  return result.rows[0] ?? null;
}

export async function getReferralPartnerByCode(code: string) {
  await ensureReferralSchema();
  const result = await runNeonQuery<ReferralPartnerRecord>(
    `SELECT * FROM referral_partners WHERE UPPER(referral_code) = UPPER($1) LIMIT 1`,
    [code]
  );
  return result.rows[0] ?? null;
}

export async function getReferralPartnerById(id: string) {
  await ensureReferralSchema();
  const result = await runNeonQuery<ReferralPartnerRecord>(
    `SELECT * FROM referral_partners WHERE id = $1 LIMIT 1`,
    [id]
  );
  return result.rows[0] ?? null;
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
  }>
) {
  await ensureReferralSchema();

  const existing = await getReferralPartnerById(id);
  if (!existing) return null;

  let nextSlug = existing.slug;
  if (patch.slug !== undefined) {
    nextSlug = await ensureUniqueSlug(slugifyCompany(patch.slug), id);
  } else if (patch.company_name && existing.status === 'pending') {
    // keep existing slug unless explicitly changed
  }

  let nextCode = existing.referral_code;
  if (patch.referral_code !== undefined) {
    nextCode = await ensureUniqueReferralCode(patch.referral_code.toUpperCase(), id);
  }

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
      updated_at = NOW()
    WHERE id = $13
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
      id,
    ]
  );

  return result.rows[0] ?? null;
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
