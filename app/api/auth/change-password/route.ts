import { NextRequest, NextResponse } from 'next/server';
import { requireAdminActor } from '@/app/lib/auth/adminActor';
import { runNeonQuery } from '@/app/lib/db/neon';
import { hashPassword } from '@/app/lib/auth/password';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminActor(request);
    if ('error' in auth) return auth.error;
    if (auth.actor.isBot) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { newPassword } = await request.json();
    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 });
    }

    const passwordHash = await hashPassword(newPassword);
    await runNeonQuery('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, auth.actor.id]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Change password error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
