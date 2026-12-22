import { NextResponse } from 'next/server';
import { resolveAdminActor } from '@/app/lib/auth/adminActor';
import { runNeonQuery } from '@/app/lib/db/neon';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const actor = await resolveAdminActor(request);
    if (!actor) {
      return NextResponse.json({ success: false, user: null, error: 'Unauthorized' }, { status: 401 });
    }

    if (actor.isBot) {
      return NextResponse.json({
        success: true,
        user: {
          id: actor.id,
          email: actor.email,
          role: actor.role,
          full_name: actor.name,
          created_at: null,
          last_sign_in: null,
        },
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
      user,
    });
    
  } catch (error) {
    console.error('Get admin user error:', error);
    return NextResponse.json({
      success: false,
      user: null,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
} 