import { NextRequest, NextResponse } from 'next/server';
import {
  ensureContactSubmissionSchema,
  getAttributedReferralLeadCounts,
  listAttributedReferralLeads,
} from '@/app/lib/db/contactRepository';
import { ensureReferralSchema } from '@/app/lib/db/referralRepository';
import { denyUnlessAdmin } from '@/app/lib/auth/adminActor';
import { serverLogger } from '@/app/lib/logger';

export async function GET(request: NextRequest) {
  try {
    const denied = await denyUnlessAdmin(request);
    if (denied) return denied;
    await ensureContactSubmissionSchema();
    await ensureReferralSchema();

    const { searchParams } = new URL(request.url);
    const [data, counts] = await Promise.all([
      listAttributedReferralLeads({
        referralCode: searchParams.get('referral_code'),
        partnerId: searchParams.get('partner_id'),
        limit: searchParams.get('limit'),
      }),
      getAttributedReferralLeadCounts(),
    ]);

    return NextResponse.json({ data, counts });
  } catch (error) {
    serverLogger.error('Admin referral leads GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch successful referrals' }, { status: 500 });
  }
}
