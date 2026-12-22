import { NextRequest, NextResponse } from 'next/server';
import {
  ensureReferralSchema,
  getReferralPartnerBySlug,
} from '@/app/lib/db/referralRepository';
import { listCatalogRecords } from '@/app/lib/db/catalogRepository';
import { ensureCalendarSchema } from '@/app/lib/db/calendarRepository';
import { serverLogger } from '@/app/lib/logger';

type TrainingRow = {
  id: string;
  title: string;
  description?: string | null;
  duration?: string | null;
  duration_days?: number | null;
  price?: number | null;
  category?: string | null;
};

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ company: string }> | { company: string } }
) {
  try {
    await ensureReferralSchema();
    await ensureCalendarSchema();

    const params = await Promise.resolve(context.params);
    const slug = String(params.company || '').trim().toLowerCase();
    if (!slug) {
      return NextResponse.json({ error: 'Company slug is required' }, { status: 400 });
    }

    const partner = await getReferralPartnerBySlug(slug);
    if (!partner || partner.status !== 'approved') {
      return NextResponse.json({ error: 'Referral partner not found' }, { status: 404 });
    }

    const [technical, nonTechnical] = await Promise.all([
      listCatalogRecords('technical_trainings', 'true', null),
      listCatalogRecords('non_technical_trainings', 'true', null),
    ]);

    const mapTraining = (row: Record<string, unknown>, trainingTable: string) => ({
      id: String(row.id),
      title: String(row.title || ''),
      description: row.description ? String(row.description) : null,
      duration: row.duration ? String(row.duration) : null,
      duration_days:
        row.duration_days === null || row.duration_days === undefined
          ? null
          : Number(row.duration_days),
      price: row.price === null || row.price === undefined ? null : Number(row.price),
      category: row.category ? String(row.category) : null,
      training_table: trainingTable,
      training_label:
        trainingTable === 'technical_trainings' ? 'Technical Training' : 'Non-Technical Training',
      path:
        trainingTable === 'technical_trainings'
          ? `/services/technical-trainings/${row.id}`
          : `/services/non-technical-trainings/${row.id}`,
      enable_local: row.enable_local !== false,
      enable_international: row.enable_international !== false,
    });

    const trainings = [
      ...((technical.data || []) as TrainingRow[]).map((row) =>
        mapTraining(row as unknown as Record<string, unknown>, 'technical_trainings')
      ),
      ...((nonTechnical.data || []) as TrainingRow[]).map((row) =>
        mapTraining(row as unknown as Record<string, unknown>, 'non_technical_trainings')
      ),
    ].sort((a, b) => a.title.localeCompare(b.title));

    return NextResponse.json({
      data: {
        partner: {
          id: partner.id,
          company_name: partner.company_name,
          slug: partner.slug,
          referral_code: partner.referral_code,
        },
        trainings,
      },
    });
  } catch (error) {
    serverLogger.error('Public referral partner page GET error:', error);
    return NextResponse.json({ error: 'Failed to load referral partner page' }, { status: 500 });
  }
}
