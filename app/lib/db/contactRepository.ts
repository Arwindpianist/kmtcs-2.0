import { runNeonQuery } from '@/app/lib/db/neon';

export type ContactSubmissionType = 'general' | 'training_enquiry' | 'referral_application';

export type ContactSubmissionStatus = 'new' | 'in_progress' | 'completed' | 'archived';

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
      ADD COLUMN IF NOT EXISTS training_title TEXT
  `);

  await runNeonQuery(`
    CREATE INDEX IF NOT EXISTS idx_contact_submissions_type_created
      ON contact_submissions (submission_type, created_at DESC)
  `);
  await runNeonQuery(`
    CREATE INDEX IF NOT EXISTS idx_contact_submissions_referral_code
      ON contact_submissions (referral_code)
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
  'created_at',
  'updated_at',
]);
