import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth/options';
import {
  findActiveBotByToken,
  getBotAccountById,
  isBotActive,
  touchBotUsage,
  type BotRole,
} from '@/app/lib/auth/botAccounts';
import { getRequestIp, hashToken, safeEqualHex } from '@/app/lib/auth/botCrypto';
import { ensureBotSchema } from '@/app/lib/db/botSchema';

export type AdminActor = {
  id: string;
  email: string | null;
  name: string | null;
  role: BotRole;
  isBot: boolean;
  botId: string | null;
};

export type AdminActorOptions = {
  humanAdminOnly?: boolean;
  adminRoleOnly?: boolean;
};

const GENERIC_UNAUTHORIZED = { error: 'Unauthorized' };

function unauthorized() {
  return NextResponse.json(GENERIC_UNAUTHORIZED, { status: 401 });
}

function readBearerToken(request?: Request | null): string | null {
  const header = request?.headers.get('authorization') || request?.headers.get('Authorization');
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

async function actorFromBotToken(token: string, request?: Request | null): Promise<AdminActor | null> {
  const bot = await findActiveBotByToken(token);
  if (!bot) return null;
  await touchBotUsage(bot.id, getRequestIp(request));
  return {
    id: bot.id,
    email: null,
    name: bot.name,
    role: bot.role,
    isBot: true,
    botId: bot.id,
  };
}

async function actorFromSession(request?: Request | null): Promise<AdminActor | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  if (session.user.isBot) {
    await ensureBotSchema();
    const botId = session.user.botId || session.user.id;
    const bot = await getBotAccountById(botId);
    if (!bot || !isBotActive(bot)) return null;
    if (!session.user.tokenHash || !safeEqualHex(bot.token_hash, session.user.tokenHash)) {
      return null;
    }
    if (session.user.botExpiresAt && new Date(session.user.botExpiresAt).getTime() <= Date.now()) {
      return null;
    }
    await touchBotUsage(bot.id, getRequestIp(request));
    return {
      id: bot.id,
      email: null,
      name: bot.name,
      role: bot.role,
      isBot: true,
      botId: bot.id,
    };
  }

  if (session.user.role !== 'admin' && session.user.role !== 'editor') {
    return null;
  }

  return {
    id: session.user.id,
    email: session.user.email || null,
    name: session.user.name || null,
    role: session.user.role,
    isBot: false,
    botId: null,
  };
}

export async function resolveAdminActor(request?: Request | null): Promise<AdminActor | null> {
  const bearer = readBearerToken(request);
  if (bearer) {
    return actorFromBotToken(bearer, request);
  }
  return actorFromSession(request);
}

export async function requireAdminActor(
  request?: Request | null,
  options: AdminActorOptions = {}
): Promise<{ actor: AdminActor } | { error: NextResponse }> {
  const actor = await resolveAdminActor(request);
  if (!actor) {
    return { error: unauthorized() };
  }
  if (options.humanAdminOnly && (actor.isBot || actor.role !== 'admin')) {
    return { error: unauthorized() };
  }
  if (options.adminRoleOnly && actor.role !== 'admin') {
    return { error: unauthorized() };
  }
  if (!actor.isBot && actor.role !== 'admin') {
    return { error: unauthorized() };
  }
  return { actor };
}

export async function requireHumanAdmin(request?: Request | null) {
  return requireAdminActor(request, { humanAdminOnly: true });
}

export async function denyUnlessAdmin(
  request?: Request | null,
  options: AdminActorOptions = {}
): Promise<NextResponse | null> {
  const result = await requireAdminActor(request, options);
  return 'error' in result ? result.error : null;
}

export function isPublicCatalogGet(request: Request): boolean {
  const status = new URL(request.url).searchParams.get('status');
  return status === 'true';
}

export function hashPresentedToken(token: string) {
  return hashToken(token);
}
