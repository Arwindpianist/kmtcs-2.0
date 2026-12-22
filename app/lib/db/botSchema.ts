import { runNeonQuery } from '@/app/lib/db/neon';

let botSchemaReady = false;

export async function ensureBotSchema() {
  if (botSchemaReady) return;

  await runNeonQuery('CREATE EXTENSION IF NOT EXISTS pgcrypto');

  await runNeonQuery(`
    CREATE TABLE IF NOT EXISTS admin_totp (
      user_id UUID PRIMARY KEY,
      secret_encrypted TEXT,
      pending_secret_encrypted TEXT,
      enabled_at TIMESTAMPTZ,
      last_used_step BIGINT,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      failure_window_started_at TIMESTAMPTZ,
      locked_until TIMESTAMPTZ,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await runNeonQuery(`
    ALTER TABLE admin_totp
      ADD COLUMN IF NOT EXISTS secret_encrypted TEXT,
      ADD COLUMN IF NOT EXISTS pending_secret_encrypted TEXT,
      ADD COLUMN IF NOT EXISTS enabled_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS last_used_step BIGINT,
      ADD COLUMN IF NOT EXISTS failed_attempts INTEGER NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS failure_window_started_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  `);

  await runNeonQuery(`
    CREATE TABLE IF NOT EXISTS admin_totp_recovery_codes (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL,
      code_hash TEXT NOT NULL,
      used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await runNeonQuery(`
    CREATE INDEX IF NOT EXISTS idx_admin_totp_recovery_user
      ON admin_totp_recovery_codes (user_id)
  `);

  await runNeonQuery(`
    CREATE TABLE IF NOT EXISTS bot_accounts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name TEXT NOT NULL,
      description TEXT,
      role TEXT NOT NULL CHECK (role IN ('admin', 'editor')),
      token_prefix TEXT NOT NULL,
      token_hash TEXT NOT NULL,
      created_by UUID NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ,
      last_used_at TIMESTAMPTZ,
      last_used_ip TEXT,
      revoked_at TIMESTAMPTZ,
      rotated_at TIMESTAMPTZ
    )
  `);

  await runNeonQuery(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_bot_accounts_token_hash
      ON bot_accounts (token_hash)
  `);

  await runNeonQuery(`
    CREATE TABLE IF NOT EXISTS bot_audit_log (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      bot_id UUID,
      actor_user_id UUID,
      action TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      ip TEXT
    )
  `);

  botSchemaReady = true;
}
