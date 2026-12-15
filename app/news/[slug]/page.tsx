import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getNewsBySlug } from '@/app/lib/db/newsRepository';
import NewsDetailClient from '../NewsDetailClient';

export const dynamic = 'force-dynamic';

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getNewsBySlug(slug, true);
  if (!post) {
    return { title: 'News' };
  }

  return {
    title: post.title,
    description: post.summary,
    openGraph: {
      title: post.title,
      description: post.summary,
      type: 'article',
      url: `https://www.kmtcs.com.my/news/${post.slug}`,
      images: post.cover_image_url
        ? [{ url: post.cover_image_url, alt: post.title }]
        : undefined,
    },
    alternates: {
      canonical: `https://www.kmtcs.com.my/news/${post.slug}`,
    },
  };
}

const SITE_URL = 'https://www.kmtcs.com.my';

export default async function NewsDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const post = await getNewsBySlug(slug, true);

  if (!post) {
    notFound();
  }

  const canonical = `${SITE_URL}/news/${post.slug}`;
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: post.title,
    description: post.summary,
    url: canonical,
    datePublished: post.published_at,
    dateModified: post.updated_at || post.published_at,
    publisher: { '@id': `${SITE_URL}/#organization` },
  };

  if (post.cover_image_url) {
    jsonLd.image = [post.cover_image_url];
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <NewsDetailClient post={post} />
    </>
  );
}
