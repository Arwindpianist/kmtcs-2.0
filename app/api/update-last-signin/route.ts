import { NextResponse } from 'next/server';
import { resolveAdminActor } from '@/app/lib/auth/adminActor';
import { runNeonQuery } from '@/app/lib/db/neon';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const actor = await resolveAdminActor(request);
    if (!actor) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    if (actor.isBot) {
      return NextResponse.json({ success: true, user: null });
    }

    const requestedUserId = body?.userId as string | undefined;
    const userId = requestedUserId && actor.role === 'admin' ? requestedUserId : actor.id;
    
    if (!userId) {
      return NextResponse.json({
        success: false,
        error: 'User ID is required'
      }, { status: 400 });
    }
    
    const result = await runNeonQuery<Record<string, unknown>>(
      'UPDATE users SET last_sign_in = NOW() WHERE id = $1 RETURNING *',
      [userId]
    );
    const user = result.rows[0] ?? null;

    return NextResponse.json({
      success: true,
      user
    });
    
  } catch (error) {
    console.error('Update last sign in error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
} 