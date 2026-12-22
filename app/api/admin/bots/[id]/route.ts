import { NextRequest, NextResponse } from 'next/server';
import { requireHumanAdmin } from '@/app/lib/auth/adminActor';
import { getRequestIp } from '@/app/lib/auth/botCrypto';
import {
  deleteBotAccount,
  getBotAccountById,
  publicBot,
  updateBotAccount,
  writeBotAudit,
  type BotRole,
} from '@/app/lib/auth/botAccounts';
import { requireFreshTotp, TotpError } from '@/app/lib/auth/totpService';
import { serverLogger } from '@/app/lib/logger';

type RouteContext = { params: Promise<{ id: string }> };

function expiryFromChoice(choice: unknown, current: string | null): string | null {
  if (choice == null || choice === '') return current;
  const value = String(choice);
  if (value === 'none') return null;
  const days = value === '1d' ? 1 : value === '30d' ? 30 : value === '7d' ? 7 : null;
  if (days == null) return current;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireHumanAdmin(request);
  if ('error' in auth) return auth.error;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const ip = getRequestIp(request);
    await requireFreshTotp(auth.actor.id, String(body.totpCode || ''), ip, 'bot_update');

    const existing = await getBotAccountById(id);
    if (!existing) {
      return NextResponse.json({ error: 'Bot not found' }, { status: 404 });
    }

    const role: BotRole | undefined =
      body.role === 'editor' || body.role === 'admin' ? body.role : undefined;
    const updated = await updateBotAccount(id, {
      role,
      expiresAt: body.expiry === undefined ? undefined : expiryFromChoice(body.expiry, existing.expires_at),
      name: body.name ? String(body.name).trim() : undefined,
      description: body.description === undefined ? undefined : String(body.description || '').trim() || null,
    });
    await writeBotAudit({ botId: id, actorUserId: auth.actor.id, action: 'bot_update', ip });
    return NextResponse.json({ data: updated ? publicBot(updated) : null });
  } catch (error) {
    if (error instanceof TotpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    serverLogger.error('Update bot error');
    return NextResponse.json({ error: 'Failed to update bot' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const auth = await requireHumanAdmin(request);
  if ('error' in auth) return auth.error;

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const ip = getRequestIp(request);
    await requireFreshTotp(auth.actor.id, String(body.totpCode || ''), ip, 'bot_delete');
    const deleted = await deleteBotAccount(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Bot not found' }, { status: 404 });
    }
    await writeBotAudit({ botId: id, actorUserId: auth.actor.id, action: 'bot_delete', ip });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof TotpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    serverLogger.error('Delete bot error');
    return NextResponse.json({ error: 'Failed to delete bot' }, { status: 500 });
  }
}
