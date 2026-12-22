import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { requireHumanAdmin } from '@/app/lib/auth/adminActor';
import { getRequestIp } from '@/app/lib/auth/botCrypto';
import {
  confirmTotpSetup,
  getTotpStatus,
  resetTotp,
  startTotpSetup,
  TotpError,
} from '@/app/lib/auth/totpService';
import { serverLogger } from '@/app/lib/logger';

function totpErrorResponse(error: unknown) {
  if (error instanceof TotpError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  serverLogger.error('TOTP route error');
  return NextResponse.json({ error: 'Failed to process TOTP request' }, { status: 500 });
}

export async function GET(request: NextRequest) {
  const auth = await requireHumanAdmin(request);
  if ('error' in auth) return auth.error;
  try {
    return NextResponse.json({ data: await getTotpStatus(auth.actor.id) });
  } catch (error) {
    return totpErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireHumanAdmin(request);
  if ('error' in auth) return auth.error;

  try {
    const body = await request.json();
    const action = String(body.action || '').trim();
    const ip = getRequestIp(request);

    if (action === 'setup') {
      const setup = await startTotpSetup(auth.actor.id, auth.actor.email || 'admin');
      const qrDataUrl = await QRCode.toDataURL(setup.otpauthUrl, { margin: 1, width: 220 });
      return NextResponse.json({
        data: {
          secret: setup.secret,
          qrDataUrl,
        },
      });
    }

    if (action === 'confirm') {
      const result = await confirmTotpSetup(auth.actor.id, String(body.code || ''), ip);
      return NextResponse.json({ data: { recoveryCodes: result.recoveryCodes } });
    }

    if (action === 'reset') {
      await resetTotp({
        userId: auth.actor.id,
        totpCode: body.code ? String(body.code) : undefined,
        recoveryCode: body.recoveryCode ? String(body.recoveryCode) : undefined,
        ip,
      });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Unknown TOTP action' }, { status: 400 });
  } catch (error) {
    return totpErrorResponse(error);
  }
}
