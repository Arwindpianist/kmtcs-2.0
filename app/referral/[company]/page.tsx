import { notFound } from 'next/navigation';
import {
  ensureReferralSchema,
  getReferralPartnerBySlug,
} from '@/app/lib/db/referralRepository';
import { listCatalogRecords } from '@/app/lib/db/catalogRepository';
import { ensureCalendarSchema } from '@/app/lib/db/calendarRepository';
import ReferralPartnerClient, { type PartnerTraining } from './ReferralPartnerClient';

type PageProps = {
  params: Promise<{ company: string }> | { company: string };
};

export async function generateMetadata({ params }: PageProps) {
  const resolved = await Promise.resolve(params);
  const slug = String(resolved.company || '').trim().toLowerCase();
  await ensureReferralSchema();
  const partner = await getReferralPartnerBySlug(slug);
  if (!partner || partner.status !== 'approved') {
    return { title: 'Referral Partner | KMTCS' };
  }
  return {
    title: `${partner.company_name} Referral Links | KMTCS`,
    description: `Tracked KMTCS training links for ${partner.company_name}.`,
  };
}

export default async function ReferralPartnerPage({ params }: PageProps) {
  const resolved = await Promise.resolve(params);
  const slug = String(resolved.company || '').trim().toLowerCase();

  await ensureReferralSchema();
  await ensureCalendarSchema();

  const partner = await getReferralPartnerBySlug(slug);
  if (!partner || partner.status !== 'approved') {
    notFound();
  }

  const [technical, nonTechnical] = await Promise.all([
    listCatalogRecords('technical_trainings', 'true', null),
    listCatalogRecords('non_technical_trainings', 'true', null),
  ]);

  const mapTraining = (
    row: Record<string, unknown>,
    trainingTable: 'technical_trainings' | 'non_technical_trainings'
  ): PartnerTraining => ({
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
    ...((technical.data || []) as Record<string, unknown>[]).map((row) =>
      mapTraining(row, 'technical_trainings')
    ),
    ...((nonTechnical.data || []) as Record<string, unknown>[]).map((row) =>
      mapTraining(row, 'non_technical_trainings')
    ),
  ].sort((a, b) => a.title.localeCompare(b.title));

  return (
    <ReferralPartnerClient
      partner={{
        id: partner.id,
        company_name: partner.company_name,
        slug: partner.slug,
        referral_code: partner.referral_code,
        enable_local_links: partner.enable_local_links,
        enable_international_links: partner.enable_international_links,
        intl_duration_days: partner.intl_duration_days,
        intl_price: partner.intl_price,
        intl_currency: 'usd',
      }}
      trainings={trainings}
    />
  );
}
