import { runNeonQuery } from '@/app/lib/db/neon';
import { ensureBotSchema } from '@/app/lib/db/botSchema';
import {
  decryptSecret,
  encryptSecret,
  generateRecoveryCodes,
  hashRecoveryCode,
  hasBotEncryptionKey,
  normalizeRecoveryCode,
  safeEqualHex,
} from '@/app/lib/auth/botCrypto';
import { buildOtpAuthUrl, generateTotpSecret, verifyTotpCode } from '@/app/lib/auth/totp';
import { writeBotAudit } from '@/app/lib/auth/botAccounts';
import { serverLogger } from '@/app/lib/logger';

type TotpRow = {
  user_id: string;
  secret_encrypted: string | null;
  pending_secret_encrypted: string | null;
  enabled_at: string | null;
  last_used_step: string | number | null;
  failed_attempts: number;
  failure_window_started_at: string | null;
  locked_until: string | null;
};

const LOCK_AFTER = 5;
const LOCK_WINDOW_MS = 15 * 60 * 1000;

export class TotpError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

async function getTotpRow(userId: string): Promise<TotpRow | null> {
  await ensureBotSchema();
  const result = await runNeonQuery<TotpRow>(
    `
    SELECT user_id, secret_encrypted, pending_secret_encrypted, enabled_at, last_used_step,
           failed_attempts, failure_window_started_at, locked_until
    FROM admin_totp
    WHERE user_id = $1
    LIMIT 1
    `,
    [userId]
  );
  return result.rows[0] ?? null;
}

async function upsertTotpRow(userId: string) {
  await runNeonQuery(
    `
    INSERT INTO admin_totp (user_id)
    VALUES ($1)
    ON CONFLICT (user_id) DO NOTHING
    `,
    [userId]
  );
}

function assertEncryptionReady() {
  if (!hasBotEncryptionKey()) {
    throw new TotpError('Bot token encryption is not configured', 503);
  }
}

function isLocked(row: TotpRow | null): boolean {
  return Boolean(row?.locked_until && new Date(row.locked_until).getTime() > Date.now());
}

async function recordTotpFailure(userId: string, ip: string | null, action: string) {
  const row = await getTotpRow(userId);
  const now = Date.now();
  const windowStart = row?.failure_window_started_at
    ? new Date(row.failure_window_started_at).getTime()
    : 0;
  const inWindow = windowStart && now - windowStart < LOCK_WINDOW_MS;
  const attempts = inWindow ? Number(row?.failed_attempts || 0) + 1 : 1;
  const lockedUntil = attempts >= LOCK_AFTER ? new Date(now + LOCK_WINDOW_MS).toISOString() : null;

  await upsertTotpRow(userId);
  await runNeonQuery(
    `
    UPDATE admin_totp
    SET failed_attempts = $2,
        failure_window_started_at = $3,
        locked_until = $4,
        updated_at = NOW()
    WHERE user_id = $1
    `,
    [userId, attempts, inWindow ? row?.failure_window_started_at : new Date(now).toISOString(), lockedUntil]
  );
  await writeBotAudit({ actorUserId: userId, action, ip });
  serverLogger.error('TOTP verification failed', { userId, action, attempts });
}

async function clearTotpFailures(userId: string) {
  await runNeonQuery(
    `
    UPDATE admin_totp
    SET failed_attempts = 0, failure_window_started_at = NULL, locked_until = NULL, updated_at = NOW()
    WHERE user_id = $1
    `,
    [userId]
  );
}

export async function getTotpStatus(userId: string) {
  const row = await getTotpRow(userId);
  return {
    enabled: Boolean(row?.enabled_at && row.secret_encrypted),
    pending: Boolean(row?.pending_secret_encrypted && !row.enabled_at),
    locked: isLocked(row),
    encryptionReady: hasBotEncryptionKey(),
  };
}

export async function startTotpSetup(userId: string, email: string) {
  assertEncryptionReady();
  const row = await getTotpRow(userId);
  if (row?.enabled_at && row.secret_encrypted) {
    throw new TotpError('TOTP is already enabled');
  }
  if (isLocked(row)) {
    throw new TotpError('TOTP is temporarily locked', 429);
  }

  const secret = generateTotpSecret();
  await upsertTotpRow(userId);
  await runNeonQuery(
    `
    UPDATE admin_totp
    SET pending_secret_encrypted = $2, updated_at = NOW()
    WHERE user_id = $1
    `,
    [userId, encryptSecret(secret)]
  );

  return {
    secret,
    otpauthUrl: buildOtpAuthUrl(secret, email),
  };
}

export async function confirmTotpSetup(userId: string, code: string, ip: string | null) {
  assertEncryptionReady();
  const row = await getTotpRow(userId);
  if (!row?.pending_secret_encrypted) {
    throw new TotpError('Start TOTP setup first');
  }
  if (row.enabled_at) {
    throw new TotpError('TOTP is already enabled');
  }
  if (isLocked(row)) {
    throw new TotpError('TOTP is temporarily locked', 429);
  }

  const secret = decryptSecret(row.pending_secret_encrypted);
  const step = verifyTotpCode(secret, code, null);
  if (step == null) {
    await recordTotpFailure(userId, ip, 'totp_setup_failed');
    throw new TotpError('Invalid authenticator code', 401);
  }

  const recoveryCodes = generateRecoveryCodes(8);
  await runNeonQuery('DELETE FROM admin_totp_recovery_codes WHERE user_id = $1', [userId]);
  for (const recoveryCode of recoveryCodes) {
    await runNeonQuery(
      `INSERT INTO admin_totp_recovery_codes (user_id, code_hash) VALUES ($1, $2)`,
      [userId, hashRecoveryCode(recoveryCode)]
    );
  }

  await runNeonQuery(
    `
    UPDATE admin_totp
    SET secret_encrypted = pending_secret_encrypted,
        pending_secret_encrypted = NULL,
        enabled_at = NOW(),
        last_used_step = $2,
        failed_attempts = 0,
        failure_window_started_at = NULL,
        locked_until = NULL,
        updated_at = NOW()
    WHERE user_id = $1
    `,
    [userId, step]
  );
  await writeBotAudit({ actorUserId: userId, action: 'totp_enabled', ip });
  return { recoveryCodes };
}

export async function requireFreshTotp(userId: string, code: string, ip: string | null, action: string) {
  assertEncryptionReady();
  const row = await getTotpRow(userId);
  if (!row?.enabled_at || !row.secret_encrypted) {
    throw new TotpError('Set up TOTP before managing bots', 403);
  }
  if (isLocked(row)) {
    throw new TotpError('TOTP is temporarily locked', 429);
  }

  const secret = decryptSecret(row.secret_encrypted);
  const lastUsed = row.last_used_step == null ? null : Number(row.last_used_step);
  const step = verifyTotpCode(secret, code, lastUsed);
  if (step == null) {
    await recordTotpFailure(userId, ip, `${action}_totp_failed`);
    throw new TotpError('Invalid authenticator code', 401);
  }

  await runNeonQuery(
    `UPDATE admin_totp SET last_used_step = $2, updated_at = NOW() WHERE user_id = $1`,
    [userId, step]
  );
  await clearTotpFailures(userId);
}

export async function resetTotp(input: {
  userId: string;
  totpCode?: string;
  recoveryCode?: string;
  ip: string | null;
}) {
  assertEncryptionReady();
  const row = await getTotpRow(input.userId);
  if (!row?.enabled_at || !row.secret_encrypted) {
    throw new TotpError('TOTP is not enabled');
  }
  if (isLocked(row)) {
    throw new TotpError('TOTP is temporarily locked', 429);
  }

  let accepted = false;
  if (input.totpCode) {
    const secret = decryptSecret(row.secret_encrypted);
    const lastUsed = row.last_used_step == null ? null : Number(row.last_used_step);
    const step = verifyTotpCode(secret, input.totpCode, lastUsed);
    accepted = step != null;
    if (step != null) {
      await runNeonQuery(
        `UPDATE admin_totp SET last_used_step = $2 WHERE user_id = $1`,
        [input.userId, step]
      );
    }
  } else if (input.recoveryCode) {
    const presented = hashRecoveryCode(normalizeRecoveryCode(input.recoveryCode));
    const codes = await runNeonQuery<{ id: string; code_hash: string }>(
      `SELECT id, code_hash FROM admin_totp_recovery_codes WHERE user_id = $1 AND used_at IS NULL`,
      [input.userId]
    );
    const match = codes.rows.find((entry) => safeEqualHex(entry.code_hash, presented));
    if (match) {
      await runNeonQuery(
        `UPDATE admin_totp_recovery_codes SET used_at = NOW() WHERE id = $1`,
        [match.id]
      );
      accepted = true;
    }
  }

  if (!accepted) {
    await recordTotpFailure(input.userId, input.ip, 'totp_reset_failed');
    throw new TotpError('Invalid authenticator or recovery code', 401);
  }

  await runNeonQuery('DELETE FROM admin_totp_recovery_codes WHERE user_id = $1', [input.userId]);
  await runNeonQuery(
    `
    UPDATE admin_totp
    SET secret_encrypted = NULL,
        pending_secret_encrypted = NULL,
        enabled_at = NULL,
        last_used_step = NULL,
        failed_attempts = 0,
        failure_window_started_at = NULL,
        locked_until = NULL,
        updated_at = NOW()
    WHERE user_id = $1
    `,
    [input.userId]
  );
  await writeBotAudit({ actorUserId: input.userId, action: 'totp_reset', ip: input.ip });
}
