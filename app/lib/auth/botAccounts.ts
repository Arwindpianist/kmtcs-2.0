import { runNeonQuery } from '@/app/lib/db/neon';
import { ensureBotSchema } from '@/app/lib/db/botSchema';
import { generateBotToken, hashToken, isBotTokenFormat, safeEqualHex } from '@/app/lib/auth/botCrypto';

export type BotRole = 'admin' | 'editor';

export type BotAccount = {
  id: string;
  name: string;
  description: string | null;
  role: BotRole;
  token_prefix: string;
  token_hash: string;
  created_by: string;
  created_at: string;
  expires_at: string | null;
  last_used_at: string | null;
  last_used_ip: string | null;
  revoked_at: string | null;
  rotated_at: string | null;
};

export type BotStatus = 'active' | 'expired' | 'revoked';

const BOT_SELECT = `
  id, name, description, role, token_prefix, token_hash, created_by, created_at,
  expires_at, last_used_at, last_used_ip, revoked_at, rotated_at
`;

export function getBotStatus(bot: Pick<BotAccount, 'revoked_at' | 'expires_at'>): BotStatus {
  if (bot.revoked_at) return 'revoked';
  if (bot.expires_at && new Date(bot.expires_at).getTime() <= Date.now()) return 'expired';
  return 'active';
}

export function isBotActive(bot: Pick<BotAccount, 'revoked_at' | 'expires_at'>): boolean {
  return getBotStatus(bot) === 'active';
}

export async function listBotAccounts(): Promise<BotAccount[]> {
  await ensureBotSchema();
  const result = await runNeonQuery<BotAccount>(
    `SELECT ${BOT_SELECT} FROM bot_accounts ORDER BY created_at DESC`
  );
  return result.rows;
}

export async function getBotAccountById(id: string): Promise<BotAccount | null> {
  await ensureBotSchema();
  const result = await runNeonQuery<BotAccount>(
    `SELECT ${BOT_SELECT} FROM bot_accounts WHERE id = $1 LIMIT 1`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function findActiveBotByToken(token: string): Promise<BotAccount | null> {
  if (!isBotTokenFormat(token)) return null;
  await ensureBotSchema();
  const presentedHash = hashToken(token);
  const result = await runNeonQuery<BotAccount>(
    `SELECT ${BOT_SELECT} FROM bot_accounts WHERE token_hash = $1 LIMIT 1`,
    [presentedHash]
  );
  const bot = result.rows[0];
  if (!bot || !safeEqualHex(bot.token_hash, presentedHash) || !isBotActive(bot)) {
    return null;
  }
  return bot;
}

export async function touchBotUsage(botId: string, ip: string | null) {
  await runNeonQuery(
    `UPDATE bot_accounts SET last_used_at = NOW(), last_used_ip = $2 WHERE id = $1`,
    [botId, ip]
  );
}

export async function createBotAccount(input: {
  name: string;
  description: string | null;
  role: BotRole;
  createdBy: string;
  expiresAt: string | null;
}): Promise<{ bot: BotAccount; token: string }> {
  await ensureBotSchema();
  const generated = generateBotToken();
  const result = await runNeonQuery<BotAccount>(
    `
    INSERT INTO bot_accounts (
      name, description, role, token_prefix, token_hash, created_by, expires_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING ${BOT_SELECT}
    `,
    [
      input.name,
      input.description,
      input.role,
      generated.prefix,
      generated.hash,
      input.createdBy,
      input.expiresAt,
    ]
  );
  return { bot: result.rows[0], token: generated.token };
}

export async function rotateBotToken(id: string): Promise<{ bot: BotAccount; token: string } | null> {
  const existing = await getBotAccountById(id);
  if (!existing || existing.revoked_at) return null;
  const generated = generateBotToken();
  const result = await runNeonQuery<BotAccount>(
    `
    UPDATE bot_accounts
    SET token_prefix = $2, token_hash = $3, rotated_at = NOW()
    WHERE id = $1 AND revoked_at IS NULL
    RETURNING ${BOT_SELECT}
    `,
    [id, generated.prefix, generated.hash]
  );
  const bot = result.rows[0];
  if (!bot) return null;
  return { bot, token: generated.token };
}

export async function updateBotAccount(
  id: string,
  input: { role?: BotRole; expiresAt?: string | null; name?: string; description?: string | null }
): Promise<BotAccount | null> {
  const existing = await getBotAccountById(id);
  if (!existing) return null;
  const result = await runNeonQuery<BotAccount>(
    `
    UPDATE bot_accounts
    SET
      role = $2,
      expires_at = $3,
      name = $4,
      description = $5
    WHERE id = $1
    RETURNING ${BOT_SELECT}
    `,
    [
      id,
      input.role ?? existing.role,
      input.expiresAt === undefined ? existing.expires_at : input.expiresAt,
      input.name ?? existing.name,
      input.description === undefined ? existing.description : input.description,
    ]
  );
  return result.rows[0] ?? null;
}

export async function revokeBotAccount(id: string): Promise<BotAccount | null> {
  await ensureBotSchema();
  const result = await runNeonQuery<BotAccount>(
    `
    UPDATE bot_accounts
    SET revoked_at = COALESCE(revoked_at, NOW())
    WHERE id = $1
    RETURNING ${BOT_SELECT}
    `,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function deleteBotAccount(id: string): Promise<boolean> {
  await ensureBotSchema();
  const result = await runNeonQuery(`DELETE FROM bot_accounts WHERE id = $1`, [id]);
  return (result.rowCount || 0) > 0;
}

export async function writeBotAudit(input: {
  botId?: string | null;
  actorUserId?: string | null;
  action: string;
  ip?: string | null;
}) {
  await ensureBotSchema();
  await runNeonQuery(
    `INSERT INTO bot_audit_log (bot_id, actor_user_id, action, ip) VALUES ($1, $2, $3, $4)`,
    [input.botId ?? null, input.actorUserId ?? null, input.action, input.ip ?? null]
  );
}

export function publicBot(bot: BotAccount) {
  return {
    id: bot.id,
    name: bot.name,
    description: bot.description,
    role: bot.role,
    tokenPrefix: bot.token_prefix,
    createdBy: bot.created_by,
    createdAt: bot.created_at,
    expiresAt: bot.expires_at,
    lastUsedAt: bot.last_used_at,
    lastUsedIp: bot.last_used_ip,
    revokedAt: bot.revoked_at,
    rotatedAt: bot.rotated_at,
    status: getBotStatus(bot),
  };
}
