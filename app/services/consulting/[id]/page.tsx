import type { Metadata } from 'next';
import { getCatalogRecordById } from '@/app/lib/db/catalogRepository';
import { notFound } from 'next/navigation';
import ConsultingClient from './ConsultingClient';

const SITE_URL = 'https://www.kmtcs.com.my';

interface ConsultingService {
  id: string;
  title: string;
  description: string;
  duration: string;
  price: number | null;
  objectives: string[];
  service_contents: string;
  target_audience: string;
  methodology: string;
  deliverables: string[];
  status: boolean;
  created_at: string;
}

async function getService(id: string): Promise<ConsultingService | null> {
  const { data, error } = await getCatalogRecordById('consulting_services', id);

  if (error || !data) {
    return null;
  }

  const service: ConsultingService = {
    ...(data as unknown as ConsultingService),
    objectives: Array.isArray(data.objectives) ? data.objectives : [],
    deliverables: Array.isArray(data.deliverables) ? data.deliverables : [],
  };

  return service;
}

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const service = await getService(id);
  if (!service) {
    return { title: 'Consulting Service' };
  }

  const canonical = `${SITE_URL}/services/consulting/${id}`;

  return {
    title: service.title,
    description: service.description,
    alternates: { canonical },
    openGraph: {
      title: service.title,
      description: service.description,
      url: canonical,
      siteName: 'KMTCS',
      locale: 'en_MY',
      type: 'website',
    },
  };
}

export default async function ConsultingServicePage({ params }: PageProps) {
  const { id } = await params;
  const service = await getService(id);

  if (!service) {
    notFound();
  }

  const canonical = `${SITE_URL}/services/consulting/${id}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: service.title,
    description: service.description,
    url: canonical,
    provider: { '@id': `${SITE_URL}/#organization` },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ConsultingClient service={service} />
    </>
  );
}