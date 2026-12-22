import { runNeonQuery } from '@/app/lib/db/neon';

export type CatalogTable = 'technical_trainings' | 'non_technical_trainings' | 'consulting_services';

type CatalogRecord = Record<string, unknown>;

const allowedColumns: Record<CatalogTable, Set<string>> = {
  technical_trainings: new Set([
    'title',
    'description',
    'duration',
    'duration_days',
    'price',
    'objectives',
    'course_contents',
    'target_audience',
    'methodology',
    'certification',
    'hrdcorp_approval_no',
    'service_type',
    'status',
    'image_url',
    'category',
    'brochure_url',
    'brochure_path',
    'brochure_file_name',
    'brochure_file_size',
    'brochure_mime_type',
    'brochure_updated_at',
    'enable_local',
    'enable_international',
  ]),
  non_technical_trainings: new Set([
    'title',
    'description',
    'duration',
    'duration_days',
    'price',
    'objectives',
    'course_contents',
    'target_audience',
    'methodology',
    'certification',
    'hrdcorp_approval_no',
    'status',
    'image_url',
    'category',
    'brochure_url',
    'brochure_path',
    'brochure_file_name',
    'brochure_file_size',
    'brochure_mime_type',
    'brochure_updated_at',
    'duration_days',
    'enable_local',
    'enable_international',
  ]),
  consulting_services: new Set([
    'title',
    'description',
    'duration',
    'price',
    'objectives',
    'service_contents',
    'target_audience',
    'methodology',
    'deliverables',
    'status',
    'image_url',
    'category',
  ]),
};

let trainingLocalitySchemaReady = false;

export type CatalogLocality = 'local' | 'international';

export async function ensureTrainingLocalitySchema() {
  if (trainingLocalitySchemaReady) return;

  await runNeonQuery(`
    ALTER TABLE technical_trainings
      ADD COLUMN IF NOT EXISTS enable_local BOOLEAN NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS enable_international BOOLEAN NOT NULL DEFAULT true
  `);
  await runNeonQuery(`
    ALTER TABLE non_technical_trainings
      ADD COLUMN IF NOT EXISTS enable_local BOOLEAN NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS enable_international BOOLEAN NOT NULL DEFAULT true
  `);

  trainingLocalitySchemaReady = true;
}

export function courseEnablesLocality(
  course: { enable_local?: unknown; enable_international?: unknown } | null | undefined,
  locality: CatalogLocality
) {
  if (!course) return false;
  if (locality === 'international') {
    return course.enable_international !== false && course.enable_international !== 'false';
  }
  return course.enable_local !== false && course.enable_local !== 'false';
}

export function validateTrainingLocalityPayload(payload: CatalogRecord) {
  const enableLocal =
    payload.enable_local === undefined ? true : payload.enable_local === true || payload.enable_local === 'true';
  const enableInternational =
    payload.enable_international === undefined
      ? true
      : payload.enable_international === true || payload.enable_international === 'true';

  if (!enableLocal && !enableInternational) {
    return 'Enable at least one locality: local or international';
  }

  payload.enable_local = enableLocal;
  payload.enable_international = enableInternational;
  return null;
}

function sanitizePayload(table: CatalogTable, payload: CatalogRecord): CatalogRecord {
  const whitelist = allowedColumns[table];

  return Object.fromEntries(
    Object.entries(payload).filter(([key, value]) => whitelist.has(key) && value !== undefined)
  );
}

export async function listCatalogRecords(
  table: CatalogTable,
  status: string | null,
  limit: string | null,
  options?: { locality?: CatalogLocality }
) {
  if (table === 'technical_trainings' || table === 'non_technical_trainings') {
    await ensureTrainingLocalitySchema();
  }

  const values: unknown[] = [];
  const whereClauses: string[] = [];
  let sql = `SELECT * FROM ${table}`;

  if (status !== null) {
    values.push(status === 'true');
    whereClauses.push(`status = $${values.length}`);
  }

  if (options?.locality === 'local') {
    whereClauses.push('enable_local = true');
  } else if (options?.locality === 'international') {
    whereClauses.push('enable_international = true');
  }

  if (whereClauses.length > 0) {
    sql += ` WHERE ${whereClauses.join(' AND ')}`;
  }

  sql += ' ORDER BY created_at DESC';

  if (limit !== null) {
    const parsedLimit = Number.parseInt(limit, 10);
    if (!Number.isNaN(parsedLimit)) {
      values.push(parsedLimit);
      sql += ` LIMIT $${values.length}`;
    }
  }

  const result = await runNeonQuery<CatalogRecord>(sql, values);
  return { data: result.rows, error: null };
}

export async function getCatalogRecordById(table: CatalogTable, id: string) {
  if (table === 'technical_trainings' || table === 'non_technical_trainings') {
    await ensureTrainingLocalitySchema();
  }
  const result = await runNeonQuery<CatalogRecord>(`SELECT * FROM ${table} WHERE id = $1 LIMIT 1`, [id]);
  return { data: result.rows[0] ?? null, error: null };
}

export async function createCatalogRecord(table: CatalogTable, payload: CatalogRecord) {
  if (table === 'technical_trainings' || table === 'non_technical_trainings') {
    await ensureTrainingLocalitySchema();
    const localityError = validateTrainingLocalityPayload(payload);
    if (localityError) {
      return { data: null, error: new Error(localityError) };
    }
  }
  const cleanPayload = sanitizePayload(table, payload);

  const entries = Object.entries(cleanPayload);
  if (entries.length === 0) {
    return { data: null, error: new Error('No valid fields provided for insert') };
  }

  const columns = entries.map(([key]) => `"${key}"`).join(', ');
  const placeholders = entries.map((_, index) => `$${index + 1}`).join(', ');
  const values = entries.map(([, value]) => value);

  const result = await runNeonQuery<CatalogRecord>(
    `INSERT INTO ${table} (${columns}) VALUES (${placeholders}) RETURNING *`,
    values
  );

  return { data: result.rows[0] ?? null, error: null };
}

export async function updateCatalogRecord(table: CatalogTable, id: string, payload: CatalogRecord) {
  if (table === 'technical_trainings' || table === 'non_technical_trainings') {
    await ensureTrainingLocalitySchema();
    if (payload.enable_local !== undefined || payload.enable_international !== undefined) {
      const existing = await getCatalogRecordById(table, id);
      const nextPayload = {
        enable_local:
          payload.enable_local !== undefined ? payload.enable_local : existing.data?.enable_local,
        enable_international:
          payload.enable_international !== undefined
            ? payload.enable_international
            : existing.data?.enable_international,
      };
      const localityError = validateTrainingLocalityPayload(nextPayload);
      if (localityError) {
        return { data: null, error: new Error(localityError) };
      }
      payload.enable_local = nextPayload.enable_local;
      payload.enable_international = nextPayload.enable_international;
    }
  }
  const cleanPayload = sanitizePayload(table, payload);

  const entries = Object.entries(cleanPayload);
  if (entries.length === 0) {
    return { data: null, error: new Error('No valid fields provided for update') };
  }

  const setClause = entries.map(([key], index) => `"${key}" = $${index + 1}`).join(', ');
  const values = entries.map(([, value]) => value);
  values.push(id);

  const result = await runNeonQuery<CatalogRecord>(
    `UPDATE ${table} SET ${setClause} WHERE id = $${values.length} RETURNING *`,
    values
  );

  return { data: result.rows[0] ?? null, error: null };
}

export async function deleteCatalogRecord(table: CatalogTable, id: string) {
  await runNeonQuery(`DELETE FROM ${table} WHERE id = $1`, [id]);
  return { error: null };
}
