import type { Metadata } from 'next';
import { listCatalogRecords } from '@/app/lib/db/catalogRepository';
import TechnicalTrainingsClient from './TechnicalTrainingsClient';

const SITE_URL = 'https://www.kmtcs.com.my';

export const metadata: Metadata = {
  title: 'Technical Training Programs',
  description:
    'Comprehensive technical training programmes from KMTCS to enhance engineering, systems, and operational skills in Malaysia.',
  alternates: {
    canonical: `${SITE_URL}/services/technical-trainings`,
  },
  openGraph: {
    title: 'Technical Training Programs | KMTCS',
    description:
      'Comprehensive technical training solutions designed to enhance your team skills and expertise.',
    url: `${SITE_URL}/services/technical-trainings`,
    siteName: 'KMTCS',
    locale: 'en_MY',
    type: 'website',
  },
};

export const revalidate = 3600;

function mapTechnicalTraining(row: Record<string, unknown>) {
  const price = row.price == null || row.price === '' ? null : Number(row.price);
  return {
    ...(row as unknown as Parameters<typeof TechnicalTrainingsClient>[0]['trainings'][number]),
    price: Number.isFinite(price) ? price : null,
    objectives: Array.isArray(row.objectives) ? row.objectives : [],
  };
}

export default async function TechnicalTrainingsPage() {
  const { data } = await listCatalogRecords('technical_trainings', 'true', null, { locality: 'local' });
  const trainings = (data ?? []).map(mapTechnicalTraining);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: trainings.map((training, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Course',
        name: training.title,
        description: training.description,
        url: `${SITE_URL}/services/technical-trainings/${training.id}`,
        provider: { '@id': `${SITE_URL}/#organization` },
      },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <TechnicalTrainingsClient trainings={trainings} />
    </>
  );
}