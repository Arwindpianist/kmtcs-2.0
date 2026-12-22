import { runNeonQuery } from '@/app/lib/db/neon';

export type PaymentTrainingTable = 'technical_trainings' | 'non_technical_trainings';
export type PaymentAmountMode = 'total' | 'per_head';
export type PaymentCurrency = 'myr' | 'usd';
export type PaymentLocalityMode = 'local' | 'international';

export interface PaymentLinkRecord {
  id: string;
  training_table: PaymentTrainingTable;
  training_id: string;
  training_title: string;
  amount_mode: PaymentAmountMode;
  amount_myr: number;
  currency: PaymentCurrency;
  duration_days: number | null;
  stripe_product_id: string | null;
  stripe_price_id: string | null;
  stripe_payment_link_id: string | null;
  payment_link_url: string;
  customer_name: string | null;
  company_name: string | null;
  customer_email: string | null;
  notes: string | null;
  status: boolean;
  locality_mode: PaymentLocalityMode;
  created_at: string;
  updated_at: string;
}

let paymentLinkSchemaReady = false;

function mapPaymentLinkRow(row: PaymentLinkRecord): PaymentLinkRecord {
  const currency = row.currency === 'usd' ? 'usd' : 'myr';
  const locality =
    row.locality_mode === 'international' || row.locality_mode === 'local'
      ? row.locality_mode
      : currency === 'usd'
        ? 'international'
        : 'local';
  return {
    ...row,
    amount_myr: Number(row.amount_myr),
    currency,
    locality_mode: locality,
    stripe_product_id: row.stripe_product_id || null,
    stripe_price_id: row.stripe_price_id || null,
    stripe_payment_link_id: row.stripe_payment_link_id || null,
  };
}

export async function ensurePaymentLinkSchema() {
  if (paymentLinkSchemaReady) return;

  await runNeonQuery('CREATE EXTENSION IF NOT EXISTS pgcrypto');
  await runNeonQuery(`
    CREATE TABLE IF NOT EXISTS payment_links (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      training_table TEXT NOT NULL CHECK (training_table IN ('technical_trainings', 'non_technical_trainings')),
      training_id UUID NOT NULL,
      training_title TEXT NOT NULL,
      amount_mode TEXT NOT NULL CHECK (amount_mode IN ('total', 'per_head')),
      amount_myr NUMERIC(12, 2) NOT NULL CHECK (amount_myr > 0),
      stripe_product_id TEXT,
      stripe_price_id TEXT,
      stripe_payment_link_id TEXT,
      payment_link_url TEXT NOT NULL UNIQUE,
      customer_name TEXT,
      company_name TEXT,
      customer_email TEXT,
      notes TEXT,
      status BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await runNeonQuery(`
    ALTER TABLE payment_links
      ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'myr',
      ADD COLUMN IF NOT EXISTS duration_days INTEGER,
      ADD COLUMN IF NOT EXISTS locality_mode TEXT
  `);

  await runNeonQuery(`
    ALTER TABLE payment_links
      ALTER COLUMN stripe_product_id DROP NOT NULL,
      ALTER COLUMN stripe_price_id DROP NOT NULL,
      ALTER COLUMN stripe_payment_link_id DROP NOT NULL
  `);

  await runNeonQuery(`
    UPDATE payment_links
    SET locality_mode = CASE
      WHEN currency = 'usd' THEN 'international'
      ELSE 'local'
    END
    WHERE locality_mode IS NULL OR locality_mode NOT IN ('local', 'international')
  `);

  await runNeonQuery(`
    CREATE INDEX IF NOT EXISTS idx_payment_links_training
      ON payment_links (training_table, training_id)
  `);
  await runNeonQuery(`
    CREATE INDEX IF NOT EXISTS idx_payment_links_status_created
      ON payment_links (status, created_at DESC)
  `);
  await runNeonQuery(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_links_stripe_link
      ON payment_links (stripe_payment_link_id)
      WHERE stripe_payment_link_id IS NOT NULL
  `);

  paymentLinkSchemaReady = true;
}

export async function createPaymentLinkRecord(
  payload: Omit<PaymentLinkRecord, 'id' | 'created_at' | 'updated_at'> & { id?: string }
) {
  await ensurePaymentLinkSchema();

  const result = await runNeonQuery<PaymentLinkRecord>(
    `
    INSERT INTO payment_links (
      id,
      training_table,
      training_id,
      training_title,
      amount_mode,
      amount_myr,
      currency,
      duration_days,
      stripe_product_id,
      stripe_price_id,
      stripe_payment_link_id,
      payment_link_url,
      customer_name,
      company_name,
      customer_email,
      notes,
      status,
      locality_mode
    ) VALUES (
      COALESCE($18::uuid, gen_random_uuid()),
      $1, $2, $3, $4, $5,
      $6, $7, $8, $9, $10,
      $11, $12, $13, $14, $15, $16, $17
    )
    RETURNING *
    `,
    [
      payload.training_table,
      payload.training_id,
      payload.training_title,
      payload.amount_mode,
      payload.amount_myr,
      payload.currency || 'myr',
      payload.duration_days ?? null,
      payload.stripe_product_id ?? null,
      payload.stripe_price_id ?? null,
      payload.stripe_payment_link_id ?? null,
      payload.payment_link_url,
      payload.customer_name ?? null,
      payload.company_name ?? null,
      payload.customer_email ?? null,
      payload.notes ?? null,
      payload.status,
      payload.locality_mode,
      payload.id || null,
    ]
  );

  return mapPaymentLinkRow(result.rows[0]);
}

export async function listPaymentLinks(params: {
  status?: string | null;
  search?: string | null;
  limit?: string | null;
}) {
  await ensurePaymentLinkSchema();

  const values: unknown[] = [];
  const where: string[] = [];
  let sql = 'SELECT * FROM payment_links';

  if (params.status !== null && params.status !== undefined) {
    values.push(params.status === 'true');
    where.push(`status = $${values.length}`);
  }

  if (params.search) {
    values.push(`%${params.search}%`);
    where.push(
      `(training_title ILIKE $${values.length} OR COALESCE(customer_name, '') ILIKE $${values.length} OR COALESCE(company_name, '') ILIKE $${values.length})`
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

  const result = await runNeonQuery<PaymentLinkRecord>(sql, values);
  return result.rows.map(mapPaymentLinkRow);
}

export async function getPaymentLinkById(id: string) {
  await ensurePaymentLinkSchema();
  const result = await runNeonQuery<PaymentLinkRecord>(
    'SELECT * FROM payment_links WHERE id = $1 LIMIT 1',
    [id]
  );
  return result.rows[0] ? mapPaymentLinkRow(result.rows[0]) : null;
}

export async function setPaymentLinkStatus(id: string, status: boolean) {
  await ensurePaymentLinkSchema();
  const result = await runNeonQuery<PaymentLinkRecord>(
    `
    UPDATE payment_links
    SET status = $1, updated_at = NOW()
    WHERE id = $2
    RETURNING *
    `,
    [status, id]
  );
  return result.rows[0] ? mapPaymentLinkRow(result.rows[0]) : null;
}

export async function updatePaymentLinkRecord(
  id: string,
  patch: Partial<
    Pick<
      PaymentLinkRecord,
      | 'training_table'
      | 'training_id'
      | 'training_title'
      | 'amount_mode'
      | 'amount_myr'
      | 'currency'
      | 'duration_days'
      | 'stripe_product_id'
      | 'stripe_price_id'
      | 'stripe_payment_link_id'
      | 'payment_link_url'
      | 'customer_name'
      | 'company_name'
      | 'customer_email'
      | 'notes'
      | 'status'
      | 'locality_mode'
    >
  >
) {
  await ensurePaymentLinkSchema();
  const existing = await getPaymentLinkById(id);
  if (!existing) return null;

  const next = { ...existing, ...patch };
  const result = await runNeonQuery<PaymentLinkRecord>(
    `
    UPDATE payment_links SET
      training_table = $1,
      training_id = $2,
      training_title = $3,
      amount_mode = $4,
      amount_myr = $5,
      currency = $6,
      duration_days = $7,
      stripe_product_id = $8,
      stripe_price_id = $9,
      stripe_payment_link_id = $10,
      payment_link_url = $11,
      customer_name = $12,
      company_name = $13,
      customer_email = $14,
      notes = $15,
      status = $16,
      locality_mode = $17,
      updated_at = NOW()
    WHERE id = $18
    RETURNING *
    `,
    [
      next.training_table,
      next.training_id,
      next.training_title,
      next.amount_mode,
      next.amount_myr,
      next.currency,
      next.duration_days,
      next.stripe_product_id,
      next.stripe_price_id,
      next.stripe_payment_link_id,
      next.payment_link_url,
      next.customer_name,
      next.company_name,
      next.customer_email,
      next.notes,
      next.status,
      next.locality_mode,
      id,
    ]
  );
  return result.rows[0] ? mapPaymentLinkRow(result.rows[0]) : null;
}
