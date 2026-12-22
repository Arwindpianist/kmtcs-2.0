import { NextRequest, NextResponse } from 'next/server';
import { requireHumanAdmin } from '@/app/lib/auth/adminActor';
import { getRequestIp } from '@/app/lib/auth/botCrypto';
import {
  createBotAccount,
  listBotAccounts,
  publicBot,
  writeBotAudit,
  type BotRole,
} from '@/app/lib/auth/botAccounts';
import { requireFreshTotp, TotpError } from '@/app/lib/auth/totpService';
import { serverLogger } from '@/app/lib/logger';

function expiryFromChoice(choice: unknown): string | null {
  const value = String(choice || '7d');
  const days = value === '1d' ? 1 : value === '30d' ? 30 : value === 'none' ? null : 7;
  if (days == null) return null;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

export async function GET(request: NextRequest) {
  const auth = await requireHumanAdmin(request);
  if ('error' in auth) return auth.error;
  try {
    const bots = await listBotAccounts();
    return NextResponse.json({ data: bots.map(publicBot) });
  } catch {
    serverLogger.error('List bots error');
    return NextResponse.json({ error: 'Failed to list bots' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireHumanAdmin(request);
  if ('error' in auth) return auth.error;

  try {
    const body = await request.json();
    const ip = getRequestIp(request);
    await requireFreshTotp(auth.actor.id, String(body.totpCode || ''), ip, 'bot_create');

    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }
    const role: BotRole = body.role === 'editor' ? 'editor' : 'admin';
    const created = await createBotAccount({
      name,
      description: body.description ? String(body.description).trim() : null,
      role,
      createdBy: auth.actor.id,
      expiresAt: expiryFromChoice(body.expiry),
    });
    await writeBotAudit({
      botId: created.bot.id,
      actorUserId: auth.actor.id,
      action: 'bot_create',
      ip,
    });
    return NextResponse.json({ data: publicBot(created.bot), token: created.token });
  } catch (error) {
    if (error instanceof TotpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    serverLogger.error('Create bot error');
    return NextResponse.json({ error: 'Failed to create bot' }, { status: 500 });
  }
}
