import type { Metadata } from 'next';
import { getCatalogRecordById } from '@/app/lib/db/catalogRepository';
import { notFound } from 'next/navigation';
import {
  redirectReferralLocalityIfNeeded,
  type PageSearchParams,
} from '@/app/lib/referralLocalityRedirect';
import NonTechnicalTrainingClient from './NonTechnicalTrainingClient';

const SITE_URL = 'https://www.kmtcs.com.my';

interface TrainingCourse {
  id: string;
  title: string;
  description: string;
  price: number | null;
  duration: string;
  target_audience: string;
  objectives: string[];
  course_contents: string;
  methodology: string;
  certification: string;
  hrdcorp_approval_no: string;
  status: boolean;
  enable_local?: boolean;
  enable_international?: boolean;
}

async function getCourse(id: string): Promise<TrainingCourse | null> {
  const { data, error } = await getCatalogRecordById('non_technical_trainings', id);

  if (error || !data) {
    return null;
  }

  const row = data as Record<string, unknown>;
  return {
    ...(row as unknown as TrainingCourse),
    price: row.price == null || row.price === '' ? null : Number(row.price),
    objectives: Array.isArray(row.objectives) ? row.objectives : [],
  };
}

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<PageSearchParams>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const course = await getCourse(id);
  if (!course) {
    return { title: 'Non-Technical Training' };
  }

  const canonical = `${SITE_URL}/services/non-technical-trainings/${id}`;

  return {
    title: course.title,
    description: course.description,
    robots: course.enable_local === false ? { index: false, follow: false } : undefined,
    alternates: { canonical },
    openGraph: {
      title: course.title,
      description: course.description,
      url: canonical,
      siteName: 'KMTCS',
      locale: 'en_MY',
      type: 'website',
    },
  };
}

export default async function NonTechnicalTrainingPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  await redirectReferralLocalityIfNeeded({
    pathname: `/services/non-technical-trainings/${id}`,
    searchParams: await searchParams,
  });
  const course = await getCourse(id);

  if (!course) {
    notFound();
  }

  const canonical = `${SITE_URL}/services/non-technical-trainings/${id}`;
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: course.title,
    description: course.description,
    url: canonical,
    provider: { '@id': `${SITE_URL}/#organization` },
  };

  if (course.price != null && Number.isFinite(course.price)) {
    jsonLd.offers = {
      '@type': 'Offer',
      price: course.price,
      priceCurrency: 'MYR',
    };
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <NonTechnicalTrainingClient course={course} />
    </>
  );
}