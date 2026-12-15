import { NextRequest, NextResponse } from 'next/server';
import { getReferralPartnerByCode } from '@/app/lib/db/referralRepository';
import { runNeonQuery } from '@/app/lib/db/neon';
import { resolveLocalityMode } from '@/app/lib/trainingPresentation';
import { serverLogger } from '@/app/lib/logger';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const trainingTable = String(searchParams.get('training_table') || '').trim();
    const trainingId = String(searchParams.get('training_id') || '').trim();
    const referralCode = String(searchParams.get('ref') || '')
      .trim()
      .toUpperCase();
    const mode = resolveLocalityMode(searchParams.get('mode'));

    if (!trainingTable || !trainingId) {
      return NextResponse.json({ error: 'training_table and training_id are required' }, { status: 400 });
    }

    const table =
      trainingTable === 'non_technical_trainings' ? 'non_technical_trainings' : 'technical_trainings';
    const trainingResult = await runNeonQuery<{ id: string; title: string }>(
      `SELECT id, title FROM ${table} WHERE id = $1 LIMIT 1`,
      [trainingId]
    );
    const training = trainingResult.rows[0];
    if (!training) {
      return NextResponse.json({ error: 'Training not found' }, { status: 404 });
    }

    if (mode === 'international') {
      if (!referralCode) {
        return NextResponse.json({ error: 'Referral code required for international mode' }, { status: 400 });
      }
      const partner = await getReferralPartnerByCode(referralCode);
      if (!partner || partner.status !== 'approved' || !partner.enable_international_links) {
        return NextResponse.json({ error: 'International referral partner unavailable' }, { status: 400 });
      }
      const canPayNow =
        partner.intl_price != null && Number.isFinite(Number(partner.intl_price)) && Number(partner.intl_price) > 0;

      return NextResponse.json({
        title: training.title,
        unitAmount: canPayNow ? Number(partner.intl_price) : null,
        currency: partner.intl_currency,
        durationDays: partner.intl_duration_days,
        partnerName: partner.company_name,
        canPayNow,
        mode: 'international',
      });
    }

    return NextResponse.json({
      title: training.title,
      unitAmount: null,
      currency: 'myr',
      durationDays: 3,
      partnerName: null,
      canPayNow: false,
      mode: 'local',
    });
  } catch (error) {
    serverLogger.error('payment-context error:', error);
    return NextResponse.json({ error: 'Failed to load payment context' }, { status: 500 });
  }
}
