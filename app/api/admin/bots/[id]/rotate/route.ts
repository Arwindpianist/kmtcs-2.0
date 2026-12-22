import { NextRequest, NextResponse } from 'next/server';
import { requireHumanAdmin } from '@/app/lib/auth/adminActor';
import { getRequestIp } from '@/app/lib/auth/botCrypto';
import { publicBot, rotateBotToken, writeBotAudit } from '@/app/lib/auth/botAccounts';
import { requireFreshTotp, TotpError } from '@/app/lib/auth/totpService';
import { serverLogger } from '@/app/lib/logger';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = await requireHumanAdmin(request);
  if ('error' in auth) return auth.error;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const ip = getRequestIp(request);
    await requireFreshTotp(auth.actor.id, String(body.totpCode || ''), ip, 'bot_rotate');
    const rotated = await rotateBotToken(id);
    if (!rotated) {
      return NextResponse.json({ error: 'Bot not found or revoked' }, { status: 404 });
    }
    await writeBotAudit({ botId: id, actorUserId: auth.actor.id, action: 'bot_rotate', ip });
    return NextResponse.json({ data: publicBot(rotated.bot), token: rotated.token });
  } catch (error) {
    if (error instanceof TotpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    serverLogger.error('Rotate bot error');
    return NextResponse.json({ error: 'Failed to rotate bot token' }, { status: 500 });
  }
}
