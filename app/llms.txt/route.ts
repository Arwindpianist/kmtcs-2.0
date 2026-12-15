import { listCatalogRecords } from '@/app/lib/db/catalogRepository';
import { listNews } from '@/app/lib/db/newsRepository';

export const revalidate = 86400;

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.SITE_URL ||
  'https://www.kmtcs.com.my';

type CatalogItem = {
  id?: unknown;
  title?: unknown;
  description?: unknown;
};

function asString(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function cleanNote(value: unknown, maxLength = 160): string {
  const text = asString(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) return '';
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

function linkLine(title: string, path: string, note?: string): string {
  const href = `${SITE_URL.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
  const suffix = note ? `: ${note}` : '';
  return `- [${title}](${href})${suffix}`;
}

function section(title: string, lines: string[]): string[] {
  if (lines.length === 0) {
    return [`## ${title}`, '', '_None currently published._', ''];
  }
  return [`## ${title}`, '', ...lines, ''];
}

function mapCatalogLinks(
  items: CatalogItem[],
  pathPrefix: string
): string[] {
  return items
    .map((item) => {
      const id = asString(item.id).trim();
      const title = asString(item.title).trim();
      if (!id || !title) return null;
      return linkLine(title, `${pathPrefix}/${id}`, cleanNote(item.description));
    })
    .filter((line): line is string => Boolean(line));
}

export async function GET() {
  const generatedAt = new Date().toISOString();

  let technicalLinks: string[] = [];
  let nonTechnicalLinks: string[] = [];
  let consultingLinks: string[] = [];
  let newsLinks: string[] = [];

  try {
    const [technical, nonTechnical, consulting, news] = await Promise.all([
      listCatalogRecords('technical_trainings', 'true', null),
      listCatalogRecords('non_technical_trainings', 'true', null),
      listCatalogRecords('consulting_services', 'true', null),
      listNews({ status: 'true' }),
    ]);

    technicalLinks = mapCatalogLinks(
      (technical.data ?? []) as CatalogItem[],
      '/services/technical-trainings'
    );
    nonTechnicalLinks = mapCatalogLinks(
      (nonTechnical.data ?? []) as CatalogItem[],
      '/services/non-technical-trainings'
    );
    consultingLinks = mapCatalogLinks(
      (consulting.data ?? []) as CatalogItem[],
      '/services/consulting'
    );
    newsLinks = news
      .map((post) => {
        const title = post.title?.trim();
        const slug = post.slug?.trim();
        if (!title || !slug) return null;
        return linkLine(title, `/news/${slug}`, cleanNote(post.summary));
      })
      .filter((line): line is string => Boolean(line));
  } catch {
    // Keep static company content available even if catalog queries fail.
  }

  const body = [
    '# KM Training & Consulting Services (KMTCS)',
    '',
    '> Malaysian training and consulting provider (est. 1994) offering technical training, non-technical/management training, and consulting services. HRDCorp, SMECorp, MOF, and SSM accredited. Business registration SA0571127-K.',
    '',
    `Base URL: ${SITE_URL.replace(/\/$/, '')}/`,
    '',
    'This file is generated from the live catalog of active trainings, consulting services, and published news. Prefer the linked pages below for current course details.',
    '',
    '## Company',
    '',
    '- Company: KM Training & Consulting Services (KMTCS)',
    '- Business Registration: SA0571127-K',
    '- Founded: 1994',
    '- Phone: +60-12-212-5360',
    '- Mobile: +60-10-217-5360',
    '- Email: info@kmtcs.com.my',
    '- Address: D5-10-3A Evergreen Park Scot Pine, Persiaran SL 1, Bandar Sungai Long, 43000 Kajang, Selangor, Malaysia',
    '',
    '## Key pages',
    '',
    linkLine('Home', '/'),
    linkLine('Services overview', '/services'),
    linkLine('Technical trainings', '/services/technical-trainings'),
    linkLine('Non-technical trainings', '/services/non-technical-trainings'),
    linkLine('Consulting services', '/services/consulting'),
    linkLine('Training calendar', '/calendar'),
    linkLine('Consultants', '/consultants'),
    linkLine('News', '/news'),
    linkLine('About', '/about'),
    linkLine('Contact', '/contact'),
    '',
    ...section('Technical trainings', technicalLinks),
    ...section('Non-technical trainings', nonTechnicalLinks),
    ...section('Consulting services', consultingLinks),
    ...section('News', newsLinks),
    '## Optional',
    '',
    linkLine('Sitemap', '/sitemap.xml'),
    linkLine('Robots', '/robots.txt'),
    linkLine('Privacy policy', '/privacy-policy'),
    linkLine('Terms of service', '/terms-of-service'),
    '',
    `Generated: ${generatedAt}`,
    '',
  ].join('\n');

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=86400',
    },
  });
}
