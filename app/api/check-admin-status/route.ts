import { NextResponse } from 'next/server';
import { resolveAdminActor } from '@/app/lib/auth/adminActor';
import { runNeonQuery } from '@/app/lib/db/neon';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const actor = await resolveAdminActor(request);
    if (!actor) {
      return NextResponse.json({ success: false, isAdmin: false, error: 'Unauthorized' }, { status: 401 });
    }

    if (actor.isBot) {
      return NextResponse.json({
        success: true,
        isAdmin: actor.role === 'admin' || actor.role === 'editor',
        user: { id: actor.id, email: actor.email, role: actor.role, full_name: actor.name },
      });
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
      'SELECT * FROM users WHERE id = $1 AND role = $2 LIMIT 1',
      [userId, 'admin']
    );
    const user = result.rows[0] ?? null;

    return NextResponse.json({
      success: true,
      isAdmin: !!user,
      user: user || null
    });
    
  } catch (error) {
    console.error('Check admin status error:', error);
    return NextResponse.json({
      success: false,
      isAdmin: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
} 