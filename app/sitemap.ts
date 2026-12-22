import type { MetadataRoute } from 'next';
import { listCatalogRecords } from '@/app/lib/db/catalogRepository';
import { listNews } from '@/app/lib/db/newsRepository';

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.SITE_URL ||
  'https://www.kmtcs.com.my';

export const revalidate = 3600;

function toDate(value: unknown): Date | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function lastMod(...candidates: unknown[]): Date | undefined {
  for (const candidate of candidates) {
    const date = toDate(candidate);
    if (date) return date;
  }
  return undefined;
}

function absolute(path: string): string {
  const base = SITE_URL.replace(/\/$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

const staticRoutes: Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
  priority: number;
}> = [
  { path: '/', changeFrequency: 'daily', priority: 1 },
  { path: '/about', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/contact', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/consultants', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/services', changeFrequency: 'weekly', priority: 0.9 },
  { path: '/services/technical-trainings', changeFrequency: 'weekly', priority: 0.9 },
  { path: '/services/non-technical-trainings', changeFrequency: 'weekly', priority: 0.9 },
  { path: '/services/consulting', changeFrequency: 'weekly', priority: 0.9 },
  { path: '/calendar', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/news', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/privacy-policy', changeFrequency: 'yearly', priority: 0.3 },
  { path: '/terms-of-service', changeFrequency: 'yearly', priority: 0.3 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: absolute(route.path),
    lastModified: new Date(),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  try {
    const [technical, nonTechnical, consulting, news] = await Promise.all([
      listCatalogRecords('technical_trainings', 'true', null, { locality: 'local' }),
      listCatalogRecords('non_technical_trainings', 'true', null, { locality: 'local' }),
      listCatalogRecords('consulting_services', 'true', null),
      listNews({ status: 'true' }),
    ]);

    for (const item of technical.data ?? []) {
      const id = String(item.id ?? '').trim();
      if (!id) continue;
      entries.push({
        url: absolute(`/services/technical-trainings/${id}`),
        lastModified: lastMod(item.updated_at, item.brochure_updated_at, item.created_at),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }

    for (const item of nonTechnical.data ?? []) {
      const id = String(item.id ?? '').trim();
      if (!id) continue;
      entries.push({
        url: absolute(`/services/non-technical-trainings/${id}`),
        lastModified: lastMod(item.updated_at, item.brochure_updated_at, item.created_at),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }

    for (const item of consulting.data ?? []) {
      const id = String(item.id ?? '').trim();
      if (!id) continue;
      entries.push({
        url: absolute(`/services/consulting/${id}`),
        lastModified: lastMod(item.updated_at, item.created_at),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }

    for (const post of news) {
      if (!post.slug?.trim()) continue;
      entries.push({
        url: absolute(`/news/${post.slug}`),
        lastModified: lastMod(post.updated_at, post.published_at, post.created_at),
        changeFrequency: 'weekly',
        priority: 0.7,
      });
    }

  } catch {
    // Keep static routes available if catalog queries fail at build/runtime.
  }

  return entries;
}
