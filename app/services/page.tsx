import type { Metadata } from 'next';
import { listCatalogRecords } from '@/app/lib/db/catalogRepository';
import ServicesPageClient from './ServicesPageClient';

const SITE_URL = 'https://www.kmtcs.com.my';

export const metadata: Metadata = {
  title: 'Services',
  description:
    'Browse active technical trainings, non-technical trainings, and consulting programmes from KMTCS in Malaysia.',
  alternates: {
    canonical: `${SITE_URL}/services`,
  },
  openGraph: {
    title: 'Services | KMTCS',
    description: 'Active training and consulting programmes for your team.',
    url: `${SITE_URL}/services`,
    siteName: 'KMTCS',
    locale: 'en_MY',
    type: 'website',
  },
};

export const revalidate = 3600;

function mapCatalogSummary(row: Record<string, unknown>) {
  const price = row.price == null || row.price === '' ? null : Number(row.price);
  return {
    id: String(row.id),
    title: String(row.title || ''),
    description: String(row.description || ''),
    duration: String(row.duration || ''),
    price: Number.isFinite(price) ? price : null,
  };
}

export default async function ServicesPage() {
  const [technicalResult, nonTechnicalResult, consultingResult] = await Promise.all([
    listCatalogRecords('technical_trainings', 'true', null, { locality: 'local' }),
    listCatalogRecords('non_technical_trainings', 'true', null, { locality: 'local' }),
    listCatalogRecords('consulting_services', 'true', null),
  ]);

  const technicalTrainings = (technicalResult.data ?? []).map(mapCatalogSummary);
  const nonTechnicalTrainings = (nonTechnicalResult.data ?? []).map(mapCatalogSummary);
  const consultingServices = (consultingResult.data ?? []).map(mapCatalogSummary);

  return (
    <ServicesPageClient
      technicalTrainings={technicalTrainings}
      nonTechnicalTrainings={nonTechnicalTrainings}
      consultingServices={consultingServices}
    />
  );
}