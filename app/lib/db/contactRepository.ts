import { runNeonQuery } from '@/app/lib/db/neon';

export type ContactSubmissionType =
  | 'general'
  | 'training_enquiry'
  | 'referral_application'
  | 'proforma_request'
  | 'payment'
  | 'custom_training';

export type ContactSubmissionStatus = 'new' | 'in_progress' | 'completed' | 'archived';

export type CommissionStatus = 'commission_pending' | 'commission_ready';

export interface ContactSubmissionRecord {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  message: string;
  status: ContactSubmissionStatus;
  submission_type: ContactSubmissionType;
  referral_code: string | null;
  referral_partner_id: string | null;
  training_table: string | null;
  training_id: string | null;
  training_title: string | null;
  hr_name: string | null;
  hr_email: string | null;
  hr_phone: string | null;
  country: string | null;
  nationality: string | null;
  locality_mode: string | null;
  pax: number | null;
  commission_status: CommissionStatus | null;
  created_at: string;
  updated_at: string;
}

let contactSchemaReady = false;

export async function ensureContactSubmissionSchema() {
  if (contactSchemaReady) return;

  await runNeonQuery('CREATE EXTENSION IF NOT EXISTS pgcrypto');

  await runNeonQuery(`
    CREATE TABLE IF NOT EXISTS contact_submissions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      company TEXT,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await runNeonQuery(`
    ALTER TABLE contact_submissions
      ADD COLUMN IF NOT EXISTS submission_type TEXT NOT NULL DEFAULT 'general',
      ADD COLUMN IF NOT EXISTS referral_code TEXT,
      ADD COLUMN IF NOT EXISTS referral_partner_id UUID,
      ADD COLUMN IF NOT EXISTS training_table TEXT,
      ADD COLUMN IF NOT EXISTS training_id UUID,
      ADD COLUMN IF NOT EXISTS training_title TEXT,
      ADD COLUMN IF NOT EXISTS hr_name TEXT,
      ADD COLUMN IF NOT EXISTS hr_email TEXT,
      ADD COLUMN IF NOT EXISTS hr_phone TEXT,
      ADD COLUMN IF NOT EXISTS country TEXT,
      ADD COLUMN IF NOT EXISTS nationality TEXT,
      ADD COLUMN IF NOT EXISTS locality_mode TEXT,
      ADD COLUMN IF NOT EXISTS pax INTEGER DEFAULT 1,
      ADD COLUMN IF NOT EXISTS commission_status TEXT
  `);

  await runNeonQuery(`
    CREATE INDEX IF NOT EXISTS idx_contact_submissions_type_created
      ON contact_submissions (submission_type, created_at DESC)
  `);
  await runNeonQuery(`
    CREATE INDEX IF NOT EXISTS idx_contact_submissions_referral_code
      ON contact_submissions (referral_code)
  `);
  await runNeonQuery(`
    CREATE INDEX IF NOT EXISTS idx_contact_submissions_commission_status
      ON contact_submissions (commission_status)
  `);

  contactSchemaReady = true;
}

export const contactWritableColumns = new Set([
  'name',
  'email',
  'phone',
  'company',
  'message',
  'status',
  'submission_type',
  'referral_code',
  'referral_partner_id',
  'training_table',
  'training_id',
  'training_title',
  'hr_name',
  'hr_email',
  'hr_phone',
  'country',
  'nationality',
  'locality_mode',
  'pax',
  'commission_status',
  'created_at',
  'updated_at',
]);

export interface AttributedReferralLead {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  message: string;
  status: string;
  submission_type: string;
  referral_code: string | null;
  referral_partner_id: string | null;
  partner_company_name: string | null;
  partner_slug: string | null;
  training_title: string | null;
  training_table: string | null;
  training_id: string | null;
  hr_name: string | null;
  hr_email: string | null;
  hr_phone: string | null;
  country: string | null;
  nationality: string | null;
  locality_mode: string | null;
  pax: number | null;
  commission_status: string | null;
  created_at: string;
  updated_at: string;
}

/** Leads attributed to a referral partner via tracked links (excludes partner applications). */
export async function listAttributedReferralLeads(params?: {
  referralCode?: string | null;
  partnerId?: string | null;
  limit?: string | null;
}) {
  await ensureContactSubmissionSchema();

  const values: unknown[] = [];
  const where: string[] = [
    `(cs.referral_code IS NOT NULL AND TRIM(cs.referral_code) <> '')`,
    `cs.submission_type <> 'referral_application'`,
  ];

  if (params?.referralCode) {
    values.push(params.referralCode.toUpperCase());
    where.push(`UPPER(cs.referral_code) = $${values.length}`);
  }

  if (params?.partnerId) {
    values.push(params.partnerId);
    where.push(`cs.referral_partner_id = $${values.length}`);
  }

  let sql = `
    SELECT
      cs.*,
      rp.company_name AS partner_company_name,
      rp.slug AS partner_slug
    FROM contact_submissions cs
    LEFT JOIN referral_partners rp
      ON rp.id = cs.referral_partner_id
      OR (cs.referral_partner_id IS NULL AND UPPER(rp.referral_code) = UPPER(cs.referral_code))
    WHERE ${where.join(' AND ')}
    ORDER BY cs.created_at DESC
  `;

  if (params?.limit) {
    const parsedLimit = Number.parseInt(params.limit, 10);
    if (!Number.isNaN(parsedLimit)) {
      values.push(parsedLimit);
      sql += ` LIMIT $${values.length}`;
    }
  }

  const result = await runNeonQuery<AttributedReferralLead>(sql, values);
  return result.rows;
}

export async function getAttributedReferralLeadCounts() {
  await ensureContactSubmissionSchema();

  const result = await runNeonQuery<{
    total: string;
    this_week: string;
    completed: string;
    commission_pending: string;
    commission_ready: string;
  }>(
    `
    SELECT
      COUNT(*)::text AS total,
      COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days')::text AS this_week,
      COUNT(*) FILTER (WHERE status = 'completed')::text AS completed,
      COUNT(*) FILTER (WHERE commission_status = 'commission_pending')::text AS commission_pending,
      COUNT(*) FILTER (WHERE commission_status = 'commission_ready')::text AS commission_ready
    FROM contact_submissions
    WHERE referral_code IS NOT NULL
      AND TRIM(referral_code) <> ''
      AND submission_type <> 'referral_application'
    `
  );

  const row = result.rows[0];
  return {
    total: Number.parseInt(row?.total || '0', 10) || 0,
    this_week: Number.parseInt(row?.this_week || '0', 10) || 0,
    completed: Number.parseInt(row?.completed || '0', 10) || 0,
    commission_pending: Number.parseInt(row?.commission_pending || '0', 10) || 0,
    commission_ready: Number.parseInt(row?.commission_ready || '0', 10) || 0,
  };
}

export async function markCommissionReadyByReferral(params: {
  referralCode?: string | null;
  email?: string | null;
  trainingId?: string | null;
}) {
  await ensureContactSubmissionSchema();

  const values: unknown[] = [];
  const where: string[] = [`commission_status = 'commission_pending'`];

  if (params.referralCode) {
    values.push(params.referralCode.toUpperCase());
    where.push(`UPPER(referral_code) = $${values.length}`);
  }
  if (params.email) {
    values.push(params.email.toLowerCase());
    where.push(`LOWER(email) = $${values.length}`);
  }
  if (params.trainingId) {
    values.push(params.trainingId);
    where.push(`training_id = $${values.length}`);
  }

  if (values.length === 0) return 0;

  const result = await runNeonQuery(
    `
    UPDATE contact_submissions
    SET commission_status = 'commission_ready', updated_at = NOW()
    WHERE ${where.join(' AND ')}
    `,
    values
  );

  return result.rowCount || 0;
}
