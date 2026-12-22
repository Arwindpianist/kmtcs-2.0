import { NextRequest, NextResponse } from 'next/server';
import { denyUnlessAdmin } from '@/app/lib/auth/adminActor';
import { ensureCalendarSchema } from '@/app/lib/db/calendarRepository';
import { runNeonQuery } from '@/app/lib/db/neon';
import { serverLogger } from '@/app/lib/logger';

type MissingTraining = {
  id: string;
  title: string;
  status: boolean | null;
  created_at: string | null;
  updated_at: string | null;
  table_name: 'technical_trainings' | 'non_technical_trainings';
};

export async function GET(request: NextRequest) {
  try {
    const denied = await denyUnlessAdmin(request);
    if (denied) return denied;
    await ensureCalendarSchema();

    const [technical, nonTechnical] = await Promise.all([
      runNeonQuery<Omit<MissingTraining, 'table_name'>>(
        `
        SELECT id, title, status, created_at, updated_at
        FROM technical_trainings
        WHERE brochure_url IS NULL OR TRIM(COALESCE(brochure_url, '')) = ''
        ORDER BY COALESCE(updated_at, created_at) DESC NULLS LAST, created_at DESC
        `
      ),
      runNeonQuery<Omit<MissingTraining, 'table_name'>>(
        `
        SELECT id, title, status, created_at, updated_at
        FROM non_technical_trainings
        WHERE brochure_url IS NULL OR TRIM(COALESCE(brochure_url, '')) = ''
        ORDER BY COALESCE(updated_at, created_at) DESC NULLS LAST, created_at DESC
        `
      ),
    ]);

    const missingTrainings: MissingTraining[] = [
      ...technical.rows.map((row) => ({ ...row, table_name: 'technical_trainings' as const })),
      ...nonTechnical.rows.map((row) => ({ ...row, table_name: 'non_technical_trainings' as const })),
    ].sort((a, b) => {
      const aTime = new Date(a.updated_at || a.created_at || 0).getTime();
      const bTime = new Date(b.updated_at || b.created_at || 0).getTime();
      return bTime - aTime;
    });

    const technicalCount = technical.rows.length;
    const nonTechnicalCount = nonTechnical.rows.length;

    return NextResponse.json({
      data: {
        missingTrainings,
        counts: {
          total: missingTrainings.length,
          technical: technicalCount,
          nonTechnical: nonTechnicalCount,
          active: missingTrainings.filter((row) => row.status).length,
        },
      },
    });
  } catch (error) {
    serverLogger.error('Brochure alerts GET error:', error);
    return NextResponse.json({ error: 'Failed to load brochure alerts' }, { status: 500 });
  }
}
