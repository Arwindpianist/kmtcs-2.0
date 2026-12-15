import type { Metadata } from 'next';
import { listCatalogRecords } from '@/app/lib/db/catalogRepository';
import ConsultingServicesClient from './ConsultingServicesClient';

const SITE_URL = 'https://www.kmtcs.com.my';

export const metadata: Metadata = {
  title: 'Consulting Services',
  description:
    'Expert consulting solutions from KMTCS to optimize operations, improve efficiency, and drive business growth in Malaysia.',
  alternates: {
    canonical: `${SITE_URL}/services/consulting`,
  },
  openGraph: {
    title: 'Consulting Services | KMTCS',
    description:
      'Expert consulting solutions to optimize your operations, improve efficiency, and drive business growth.',
    url: `${SITE_URL}/services/consulting`,
    siteName: 'KMTCS',
    locale: 'en_MY',
    type: 'website',
  },
};

export const revalidate = 3600;

function mapConsultingService(row: Record<string, unknown>) {
  return {
    ...(row as unknown as Parameters<typeof ConsultingServicesClient>[0]['services'][number]),
    objectives: Array.isArray(row.objectives) ? row.objectives : [],
  };
}

export default async function ConsultingServicesPage() {
  const { data } = await listCatalogRecords('consulting_services', 'true', null);
  const services = (data ?? []).map(mapConsultingService);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: services.map((service, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Service',
        name: service.title,
        description: service.description,
        url: `${SITE_URL}/services/consulting/${service.id}`,
        provider: { '@id': `${SITE_URL}/#organization` },
      },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ConsultingServicesClient services={services} />
    </>
  );
}