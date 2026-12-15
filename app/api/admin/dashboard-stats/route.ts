import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth/options';
import { runNeonQuery } from '@/app/lib/db/neon';
import { serverLogger } from '@/app/lib/logger';

async function safeCount(query: string) {
  try {
    const result = await runNeonQuery<{ count: string }>(query);
    return Number(result.rows[0]?.count || 0);
  } catch {
    return 0;
  }
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const [
      technicalTrainings,
      technicalTrainingsActive,
      nonTechnicalTrainings,
      nonTechnicalTrainingsActive,
      consultingServices,
      consultingServicesActive,
      contacts,
      contactsNew,
      calendarEvents,
      calendarEventsActive,
      calendarEventsUpcoming,
      upcomingEventRows,
      recentContactRows,
      referralPartners,
      referralPartnersPending,
      paymentLinks,
      paymentLinksActive,
      consultants,
      consultantsActive,
      newsPosts,
      newsPublished,
      missingBrochuresTechnical,
      missingBrochuresNonTechnical,
    ] = await Promise.all([
      safeCount('SELECT COUNT(*)::text AS count FROM technical_trainings'),
      safeCount('SELECT COUNT(*)::text AS count FROM technical_trainings WHERE status = true'),
      safeCount('SELECT COUNT(*)::text AS count FROM non_technical_trainings'),
      safeCount('SELECT COUNT(*)::text AS count FROM non_technical_trainings WHERE status = true'),
      safeCount('SELECT COUNT(*)::text AS count FROM consulting_services'),
      safeCount('SELECT COUNT(*)::text AS count FROM consulting_services WHERE status = true'),
      safeCount('SELECT COUNT(*)::text AS count FROM contact_submissions'),
      safeCount("SELECT COUNT(*)::text AS count FROM contact_submissions WHERE status = 'new'"),
      safeCount('SELECT COUNT(*)::text AS count FROM calendar_events'),
      safeCount('SELECT COUNT(*)::text AS count FROM calendar_events WHERE status = true'),
      safeCount(
        "SELECT COUNT(*)::text AS count FROM calendar_events WHERE status = true AND end_time >= NOW()"
      ),
      runNeonQuery<{
        id: string;
        title: string;
        start_time: string;
        end_time: string;
        location: string | null;
        status: boolean;
      }>(
        `
        SELECT id, title, start_time, end_time, location, status
        FROM calendar_events
        WHERE status = true
          AND end_time >= NOW()
        ORDER BY start_time ASC
        LIMIT 10
        `
      ).catch(() => ({ rows: [] as Array<{
        id: string;
        title: string;
        start_time: string;
        end_time: string;
        location: string | null;
        status: boolean;
      }> })),
      runNeonQuery<{
        id: string;
        name: string;
        email: string;
        company: string | null;
        status: string;
        created_at: string;
        submission_type: string | null;
      }>(
        `
        SELECT id, name, email, company, status, created_at, submission_type
        FROM contact_submissions
        ORDER BY created_at DESC
        LIMIT 8
        `
      ).catch(() => ({ rows: [] as Array<{
        id: string;
        name: string;
        email: string;
        company: string | null;
        status: string;
        created_at: string;
        submission_type: string | null;
      }> })),
      safeCount('SELECT COUNT(*)::text AS count FROM referral_partners'),
      safeCount("SELECT COUNT(*)::text AS count FROM referral_partners WHERE status = 'pending'"),
      safeCount('SELECT COUNT(*)::text AS count FROM payment_links'),
      safeCount('SELECT COUNT(*)::text AS count FROM payment_links WHERE status = true'),
      safeCount('SELECT COUNT(*)::text AS count FROM consultants'),
      safeCount('SELECT COUNT(*)::text AS count FROM consultants WHERE status = true'),
      safeCount('SELECT COUNT(*)::text AS count FROM news'),
      safeCount('SELECT COUNT(*)::text AS count FROM news WHERE status = true'),
      safeCount(
        `SELECT COUNT(*)::text AS count FROM technical_trainings
         WHERE brochure_url IS NULL OR TRIM(COALESCE(brochure_url, '')) = ''`
      ),
      safeCount(
        `SELECT COUNT(*)::text AS count FROM non_technical_trainings
         WHERE brochure_url IS NULL OR TRIM(COALESCE(brochure_url, '')) = ''`
      ),
    ]);

    const missingBrochures = missingBrochuresTechnical + missingBrochuresNonTechnical;

    return NextResponse.json({
      data: {
        technicalTrainings,
        technicalTrainingsActive,
        nonTechnicalTrainings,
        nonTechnicalTrainingsActive,
        consultingServices,
        consultingServicesActive,
        contacts,
        contactsNew,
        calendarEvents,
        calendarEventsActive,
        calendarEventsUpcoming,
        upcomingEvents: upcomingEventRows.rows || [],
        recentContacts: recentContactRows.rows || [],
        referralPartners,
        referralPartnersPending,
        paymentLinks,
        paymentLinksActive,
        consultants,
        consultantsActive,
        newsPosts,
        newsPublished,
        missingBrochures,
        missingBrochuresTechnical,
        missingBrochuresNonTechnical,
      },
    });
  } catch (error) {
    serverLogger.error('Admin dashboard stats error:', error);
    return NextResponse.json({ error: 'Failed to load dashboard stats' }, { status: 500 });
  }
}
