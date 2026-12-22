import { NextRequest, NextResponse } from 'next/server';
import {
  getProformaByContactSubmissionId,
  getProformaInvoiceById,
  updateProformaStatus,
} from '@/app/lib/db/proformaRepository';
import { buildProformaPdfBuffer } from '@/app/lib/proformaPdf';
import { formatMoney } from '@/app/lib/trainingPresentation';
import { sendHrProformaEmail } from '@/app/lib/emailService';
import { runNeonQuery } from '@/app/lib/db/neon';
import { ensureContactSubmissionSchema } from '@/app/lib/db/contactRepository';
import { createProformaInvoice } from '@/app/lib/db/proformaRepository';
import { getReferralPartnerByCode } from '@/app/lib/db/referralRepository';
import { denyUnlessAdmin } from '@/app/lib/auth/adminActor';
import { serverLogger } from '@/app/lib/logger';

export async function POST(request: NextRequest) {
  try {
    const denied = await denyUnlessAdmin(request);
    if (denied) return denied;
    const body = await request.json();
    const contactSubmissionId = String(body.contact_submission_id || '').trim();
    const proformaId = String(body.proforma_id || '').trim();

    let invoice = proformaId
      ? await getProformaInvoiceById(proformaId)
      : contactSubmissionId
        ? await getProformaByContactSubmissionId(contactSubmissionId)
        : null;

    // If lead has HR details but no stored proforma yet, synthesize one from the lead + partner.
    if (!invoice && contactSubmissionId) {
      await ensureContactSubmissionSchema();
      const leadResult = await runNeonQuery<{
        id: string;
        name: string;
        email: string;
        company: string | null;
        hr_name: string | null;
        hr_email: string | null;
        hr_phone: string | null;
        country: string | null;
        nationality: string | null;
        pax: number | null;
        referral_code: string | null;
        training_table: string | null;
        training_id: string | null;
        training_title: string | null;
        locality_mode: string | null;
      }>(`SELECT * FROM contact_submissions WHERE id = $1 LIMIT 1`, [contactSubmissionId]);
      const lead = leadResult.rows[0];
      if (!lead?.hr_email) {
        return NextResponse.json({ error: 'Lead has no HR email' }, { status: 400 });
      }

      const partner = lead.referral_code
        ? await getReferralPartnerByCode(lead.referral_code)
        : null;
      if (!partner?.intl_price) {
        return NextResponse.json(
          { error: 'No proforma on file and partner price is not configured' },
          { status: 400 }
        );
      }

      const pax = lead.pax && lead.pax > 0 ? lead.pax : 1;
      const unitAmount = Number(partner.intl_price);
      invoice = await createProformaInvoice({
        contact_submission_id: lead.id,
        training_table: lead.training_table,
        training_id: lead.training_id,
        training_title: lead.training_title,
        referral_partner_id: partner.id,
        referral_code: partner.referral_code,
        customer_name: lead.name,
        customer_email: lead.email,
        company: lead.company,
        hr_name: lead.hr_name,
        hr_email: lead.hr_email,
        hr_phone: lead.hr_phone,
        country: lead.country,
        nationality: lead.nationality,
        pax,
        unit_amount: unitAmount,
        total_amount: unitAmount * pax,
        currency: 'usd',
        duration_days: partner.intl_duration_days,
        locality_mode: lead.locality_mode || 'international',
        status: 'draft',
      });
    }

    if (!invoice) {
      return NextResponse.json({ error: 'Proforma not found' }, { status: 404 });
    }
    if (!invoice.hr_email) {
      return NextResponse.json({ error: 'HR email missing on proforma' }, { status: 400 });
    }

    const pdfBuffer = await buildProformaPdfBuffer({
      invoiceId: invoice.id,
      customerName: invoice.customer_name,
      customerEmail: invoice.customer_email,
      company: invoice.company,
      hrName: invoice.hr_name,
      hrEmail: invoice.hr_email,
      trainingTitle: invoice.training_title || 'Training',
      durationLabel: `${invoice.duration_days || 5} days`,
      unitAmount: Number(invoice.unit_amount),
      pax: invoice.pax,
      totalAmount: Number(invoice.total_amount),
      currency: invoice.currency,
      referralCode: invoice.referral_code,
    });

    await sendHrProformaEmail({
      hrEmail: invoice.hr_email,
      customerEmail: invoice.customer_email,
      customerName: invoice.customer_name,
      company: invoice.company,
      trainingTitle: invoice.training_title || 'Training',
      amountLabel: formatMoney(Number(invoice.total_amount), invoice.currency),
      pax: invoice.pax,
      durationLabel: `${invoice.duration_days || 5} days`,
      referralCode: invoice.referral_code,
      pdfBuffer,
      pdfFileName: `proforma-${invoice.id.slice(0, 8)}.pdf`,
    });

    await updateProformaStatus(invoice.id, 'sent');

    return NextResponse.json({ success: true, proforma_id: invoice.id });
  } catch (error) {
    serverLogger.error('email-hr-proforma error:', error);
    const message = error instanceof Error ? error.message : 'Failed to email HR';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
