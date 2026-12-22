import type { Metadata } from 'next';
import { listCatalogRecords } from '@/app/lib/db/catalogRepository';
import NonTechnicalTrainingsClient from './NonTechnicalTrainingsClient';

const SITE_URL = 'https://www.kmtcs.com.my';

export const metadata: Metadata = {
  title: 'Non-Technical Training Programs',
  description:
    'Professional development and soft skills training from KMTCS to enhance workplace effectiveness and leadership.',
  alternates: {
    canonical: `${SITE_URL}/services/non-technical-trainings`,
  },
  openGraph: {
    title: 'Non-Technical Training Programs | KMTCS',
    description:
      'Professional development and soft skills training to enhance workplace effectiveness and leadership.',
    url: `${SITE_URL}/services/non-technical-trainings`,
    siteName: 'KMTCS',
    locale: 'en_MY',
    type: 'website',
  },
};

export const revalidate = 3600;

function mapNonTechnicalTraining(row: Record<string, unknown>) {
  const price = row.price == null || row.price === '' ? null : Number(row.price);
  return {
    ...(row as unknown as Parameters<typeof NonTechnicalTrainingsClient>[0]['trainings'][number]),
    price: Number.isFinite(price) ? price : null,
    objectives: Array.isArray(row.objectives) ? row.objectives : [],
  };
}

export default async function NonTechnicalTrainingsPage() {
  const { data } = await listCatalogRecords('non_technical_trainings', 'true', null, { locality: 'local' });
  const trainings = (data ?? []).map(mapNonTechnicalTraining);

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
        url: `${SITE_URL}/services/non-technical-trainings/${training.id}`,
        provider: { '@id': `${SITE_URL}/#organization` },
      },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <NonTechnicalTrainingsClient trainings={trainings} />
    </>
  );
}