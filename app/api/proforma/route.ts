import { NextRequest, NextResponse } from 'next/server';
import { getReferralPartnerByCode } from '@/app/lib/db/referralRepository';
import { runNeonQuery } from '@/app/lib/db/neon';
import { courseEnablesLocality, getCatalogRecordById } from '@/app/lib/db/catalogRepository';
import { ensureContactSubmissionSchema } from '@/app/lib/db/contactRepository';
import { createProformaInvoice, getProformaInvoiceById } from '@/app/lib/db/proformaRepository';
import { buildProformaPdfBuffer } from '@/app/lib/proformaPdf';
import {
  coerceLocalityModeForPartner,
  formatMoney,
  resolveLocalityMode,
} from '@/app/lib/trainingPresentation';
import { sendHrProformaEmail } from '@/app/lib/emailService';
import { serverLogger } from '@/app/lib/logger';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const action = String(body.action || 'create');

    if (action === 'email_hr') {
      const id = String(body.id || '').trim();
      if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });
      const invoice = await getProformaInvoiceById(id);
      if (!invoice) return NextResponse.json({ error: 'Proforma not found' }, { status: 404 });
      if (!invoice.hr_email) {
        return NextResponse.json({ error: 'HR email is required on this proforma' }, { status: 400 });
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

      return NextResponse.json({ success: true });
    }

    const trainingTable = String(body.training_table || '').trim();
    const trainingId = String(body.training_id || '').trim();
    const referralCode =
      typeof body.referral_code === 'string' && body.referral_code.trim()
        ? body.referral_code.trim().toUpperCase()
        : null;
    const partnerForMode = referralCode ? await getReferralPartnerByCode(referralCode) : null;
    const mode = coerceLocalityModeForPartner(resolveLocalityMode(body.mode), partnerForMode);
    const paxRaw = Number.parseInt(String(body.pax ?? '1'), 10);
    const pax = Number.isFinite(paxRaw) && paxRaw > 0 ? Math.min(paxRaw, 250) : 1;

    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const company = String(body.company || '').trim() || null;
    const hrName = String(body.hr_name || '').trim();
    const hrEmail = String(body.hr_email || '').trim().toLowerCase();
    const hrPhone = String(body.hr_phone || '').trim() || null;
    const country = String(body.country || '').trim() || null;
    const nationality = String(body.nationality || '').trim() || null;

    if (!name || !email || !trainingTable || !trainingId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }
    if (!hrName || !hrEmail) {
      return NextResponse.json({ error: 'HR name and HR email are required for proforma' }, { status: 400 });
    }

    let partnerId: string | null = null;
    let unitAmount = 0;
    let currency = 'usd';
    let durationDays = mode === 'international' ? 5 : 3;

    if (mode === 'international') {
      if (!referralCode) {
        return NextResponse.json({ error: 'Referral code required' }, { status: 400 });
      }
      const partner = partnerForMode;
      if (!partner || partner.status !== 'approved' || !partner.enable_international_links) {
        return NextResponse.json({ error: 'International partner unavailable' }, { status: 400 });
      }
      if (partner.intl_price == null) {
        return NextResponse.json({ error: 'Partner price not configured' }, { status: 400 });
      }
      partnerId = partner.id;
      unitAmount = Number(partner.intl_price);
      currency = 'usd';
      durationDays = partner.intl_duration_days;
    } else {
      return NextResponse.json(
        { error: 'Proforma with fixed price is currently available for international referrals' },
        { status: 400 }
      );
    }

    const table =
      trainingTable === 'non_technical_trainings' ? 'non_technical_trainings' : 'technical_trainings';
    const trainingLookup = await getCatalogRecordById(table, trainingId);
    const training = trainingLookup.data as {
      id: string;
      title: string;
      status?: boolean;
      enable_local?: boolean;
      enable_international?: boolean;
    } | null;
    if (!training) {
      return NextResponse.json({ error: 'Training not found' }, { status: 404 });
    }
    if (!courseEnablesLocality(training, mode)) {
      return NextResponse.json(
        { error: 'This course is not available for the selected locality' },
        { status: 400 }
      );
    }

    await ensureContactSubmissionSchema();
    const contactResult = await runNeonQuery<{ id: string }>(
      `
      INSERT INTO contact_submissions (
        name, email, phone, company, message, status, submission_type,
        referral_code, referral_partner_id, training_table, training_id, training_title,
        hr_name, hr_email, hr_phone, country, nationality, locality_mode, pax, commission_status
      ) VALUES (
        $1,$2,$3,$4,$5,'new','proforma_request',$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'commission_pending'
      ) RETURNING id
      `,
      [
        name,
        email,
        hrPhone,
        company,
        `Proforma request for ${training.title} (${pax} pax)`,
        referralCode,
        partnerId,
        table,
        trainingId,
        training.title,
        hrName,
        hrEmail,
        hrPhone,
        country,
        nationality,
        'international',
        pax,
      ]
    );

    const totalAmount = unitAmount * pax;
    const invoice = await createProformaInvoice({
      contact_submission_id: contactResult.rows[0]?.id || null,
      training_table: table,
      training_id: trainingId,
      training_title: training.title,
      referral_partner_id: partnerId,
      referral_code: referralCode,
      customer_name: name,
      customer_email: email,
      company,
      hr_name: hrName,
      hr_email: hrEmail,
      hr_phone: hrPhone,
      country,
      nationality,
      pax,
      unit_amount: unitAmount,
      total_amount: totalAmount,
      currency,
      duration_days: durationDays,
      locality_mode: 'international',
      status: 'draft',
    });

    const pdfBuffer = await buildProformaPdfBuffer({
      invoiceId: invoice.id,
      customerName: name,
      customerEmail: email,
      company,
      hrName,
      hrEmail,
      trainingTitle: training.title,
      durationLabel: `${durationDays} days`,
      unitAmount,
      pax,
      totalAmount,
      currency,
      referralCode,
    });

    const pdfBase64 = pdfBuffer.toString('base64');

    return NextResponse.json({
      data: invoice,
      pdfBase64,
      fileName: `proforma-${invoice.id.slice(0, 8)}.pdf`,
      amountLabel: formatMoney(totalAmount, currency),
    });
  } catch (error) {
    serverLogger.error('Proforma POST error:', error);
    const message = error instanceof Error ? error.message : 'Failed to create proforma';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
