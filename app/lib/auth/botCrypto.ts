import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'crypto';

const TOKEN_PREFIX = 'kmtcs_bot_';
const KEY_BYTES = 32;
const IV_BYTES = 12;

function readEncryptionKey(): Buffer {
  const raw = String(process.env.BOT_TOKEN_ENCRYPTION_KEY || '').trim();
  if (!raw) {
    throw new Error('BOT_TOKEN_ENCRYPTION_KEY is not set');
  }

  const candidates = [Buffer.from(raw, 'base64'), Buffer.from(raw, 'hex'), Buffer.from(raw, 'utf8')];
  const key = candidates.find((candidate) => candidate.length === KEY_BYTES);
  if (!key) {
    throw new Error('BOT_TOKEN_ENCRYPTION_KEY must decode to 32 bytes');
  }
  return key;
}

export function hasBotEncryptionKey(): boolean {
  try {
    readEncryptionKey();
    return true;
  } catch {
    return false;
  }
}

export function encryptSecret(plainText: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', readEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptSecret(payload: string): string {
  const [version, ivB64, tagB64, dataB64] = String(payload || '').split(':');
  if (version !== 'v1' || !ivB64 || !tagB64 || !dataB64) {
    throw new Error('Invalid encrypted payload');
  }
  const decipher = createDecipheriv('aes-256-gcm', readEncryptionKey(), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]).toString('utf8');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function hashRecoveryCode(code: string): string {
  return createHash('sha256').update(normalizeRecoveryCode(code)).digest('hex');
}

export function safeEqualHex(left: string, right: string): boolean {
  const leftBuf = Buffer.from(String(left || ''), 'utf8');
  const rightBuf = Buffer.from(String(right || ''), 'utf8');
  if (leftBuf.length !== rightBuf.length) {
    timingSafeEqual(leftBuf, leftBuf);
    return false;
  }
  return timingSafeEqual(leftBuf, rightBuf);
}

export function generateBotToken(): { token: string; prefix: string; hash: string } {
  const token = `${TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`;
  return {
    token,
    prefix: token.slice(0, 16),
    hash: hashToken(token),
  };
}

export function generateRecoveryCodes(count = 8): string[] {
  return Array.from({ length: count }, () => {
    const raw = randomBytes(5).toString('hex').toUpperCase();
    return `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
  });
}

export function normalizeRecoveryCode(code: string): string {
  return String(code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function isBotTokenFormat(value: string): boolean {
  return String(value || '').startsWith(TOKEN_PREFIX) && value.length > TOKEN_PREFIX.length + 16;
}

export function getRequestIp(request?: Request | null): string | null {
  if (!request) return null;
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() || null;
  return request.headers.get('x-real-ip');
}
