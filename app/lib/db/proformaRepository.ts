import { runNeonQuery } from '@/app/lib/db/neon';

export type ProformaStatus = 'draft' | 'sent' | 'paid' | 'cancelled';

export interface ProformaInvoiceRecord {
  id: string;
  contact_submission_id: string | null;
  training_table: string | null;
  training_id: string | null;
  training_title: string | null;
  referral_partner_id: string | null;
  referral_code: string | null;
  customer_name: string;
  customer_email: string;
  company: string | null;
  hr_name: string | null;
  hr_email: string | null;
  hr_phone: string | null;
  country: string | null;
  nationality: string | null;
  pax: number;
  unit_amount: number;
  total_amount: number;
  currency: string;
  duration_days: number | null;
  locality_mode: string | null;
  pdf_path: string | null;
  status: ProformaStatus;
  created_at: string;
  updated_at: string;
}

let proformaSchemaReady = false;

export async function ensureProformaSchema() {
  if (proformaSchemaReady) return;

  await runNeonQuery('CREATE EXTENSION IF NOT EXISTS pgcrypto');
  await runNeonQuery(`
    CREATE TABLE IF NOT EXISTS proforma_invoices (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      contact_submission_id UUID,
      training_table TEXT,
      training_id UUID,
      training_title TEXT,
      referral_partner_id UUID,
      referral_code TEXT,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      company TEXT,
      hr_name TEXT,
      hr_email TEXT,
      hr_phone TEXT,
      country TEXT,
      nationality TEXT,
      pax INTEGER NOT NULL DEFAULT 1,
      unit_amount NUMERIC NOT NULL,
      total_amount NUMERIC NOT NULL,
      currency TEXT NOT NULL DEFAULT 'usd',
      duration_days INTEGER,
      locality_mode TEXT,
      pdf_path TEXT,
      status TEXT NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'sent', 'paid', 'cancelled')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await runNeonQuery(`
    CREATE INDEX IF NOT EXISTS idx_proforma_invoices_created
      ON proforma_invoices (created_at DESC)
  `);

  proformaSchemaReady = true;
}

export async function createProformaInvoice(
  input: Omit<ProformaInvoiceRecord, 'id' | 'created_at' | 'updated_at' | 'status' | 'pdf_path'> & {
    status?: ProformaStatus;
    pdf_path?: string | null;
  }
) {
  await ensureProformaSchema();

  const result = await runNeonQuery<ProformaInvoiceRecord>(
    `
    INSERT INTO proforma_invoices (
      contact_submission_id, training_table, training_id, training_title,
      referral_partner_id, referral_code, customer_name, customer_email, company,
      hr_name, hr_email, hr_phone, country, nationality, pax,
      unit_amount, total_amount, currency, duration_days, locality_mode, pdf_path, status
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22
    )
    RETURNING *
    `,
    [
      input.contact_submission_id,
      input.training_table,
      input.training_id,
      input.training_title,
      input.referral_partner_id,
      input.referral_code,
      input.customer_name,
      input.customer_email,
      input.company,
      input.hr_name,
      input.hr_email,
      input.hr_phone,
      input.country,
      input.nationality,
      input.pax,
      input.unit_amount,
      input.total_amount,
      input.currency,
      input.duration_days,
      input.locality_mode,
      input.pdf_path ?? null,
      input.status || 'draft',
    ]
  );

  return result.rows[0];
}

export async function getProformaInvoiceById(id: string) {
  await ensureProformaSchema();
  const result = await runNeonQuery<ProformaInvoiceRecord>(
    `SELECT * FROM proforma_invoices WHERE id = $1 LIMIT 1`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function updateProformaStatus(id: string, status: ProformaStatus, pdfPath?: string | null) {
  await ensureProformaSchema();
  const result = await runNeonQuery<ProformaInvoiceRecord>(
    `
    UPDATE proforma_invoices
    SET status = $2,
        pdf_path = COALESCE($3, pdf_path),
        updated_at = NOW()
    WHERE id = $1
    RETURNING *
    `,
    [id, status, pdfPath ?? null]
  );
  return result.rows[0] ?? null;
}

export async function listProformaInvoices(limit = 50) {
  await ensureProformaSchema();
  const result = await runNeonQuery<ProformaInvoiceRecord>(
    `SELECT * FROM proforma_invoices ORDER BY created_at DESC LIMIT $1`,
    [limit]
  );
  return result.rows;
}

export async function getProformaByContactSubmissionId(contactSubmissionId: string) {
  await ensureProformaSchema();
  const result = await runNeonQuery<ProformaInvoiceRecord>(
    `SELECT * FROM proforma_invoices WHERE contact_submission_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [contactSubmissionId]
  );
  return result.rows[0] ?? null;
}
