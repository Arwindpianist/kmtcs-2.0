import type { Metadata } from 'next';
import { listConsultants } from '@/app/lib/db/consultantsRepository';
import ConsultantsClient from './ConsultantsClient';

const SITE_URL = 'https://www.kmtcs.com.my';

export const metadata: Metadata = {
  title: 'Our Expert Consultants',
  description:
    'Meet KMTCS expert consultants in engineering, management, and IT training and consulting across Malaysia.',
  alternates: {
    canonical: `${SITE_URL}/consultants`,
  },
  openGraph: {
    title: 'Our Expert Consultants | KMTCS',
    description:
      'Meet KMTCS expert consultants dedicated to helping your organization perform at its best.',
    url: `${SITE_URL}/consultants`,
    siteName: 'KMTCS',
    locale: 'en_MY',
    type: 'website',
  },
};

export const revalidate = 3600;

export default async function ConsultantsPage() {
  const consultants = await listConsultants();

  const personJsonLd = consultants.map((consultant) => ({
    '@type': 'Person',
    name: consultant.name,
    jobTitle: consultant.role,
    description: consultant.short_bio || consultant.full_bio,
    url: `${SITE_URL}/consultants#consultant-${consultant.id}`,
    image: consultant.image_url || undefined,
  }));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': personJsonLd,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ConsultantsClient consultants={consultants} />
    </>
  );
}