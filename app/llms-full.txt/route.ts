import { listCatalogRecords } from '@/app/lib/db/catalogRepository';
import { listNews } from '@/app/lib/db/newsRepository';

export const revalidate = 86400;

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.SITE_URL ||
  'https://www.kmtcs.com.my';

function asString(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function cleanText(value: unknown, maxLength = 1200): string {
  const text = asString(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

function absolute(path: string): string {
  const base = SITE_URL.replace(/\/$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

function catalogSection(
  heading: string,
  items: Record<string, unknown>[],
  pathPrefix: string,
  contentsKey: 'course_contents' | 'service_contents'
): string[] {
  if (items.length === 0) {
    return [`## ${heading}`, '', '_None currently published._', ''];
  }

  const blocks: string[] = [`## ${heading}`, ''];
  for (const item of items) {
    const id = asString(item.id).trim();
    const title = asString(item.title).trim();
    if (!id || !title) continue;

    blocks.push(`### ${title}`);
    blocks.push('');
    blocks.push(`- URL: ${absolute(`${pathPrefix}/${id}`)}`);
    if (item.duration) blocks.push(`- Duration: ${asString(item.duration)}`);
    if (item.price != null && item.price !== '') {
      blocks.push(`- Fee: MYR ${asString(item.price)}`);
    } else {
      blocks.push('- Fee: Request a quote');
    }
    if (item.hrdcorp_approval_no) {
      blocks.push(`- HRDCorp approval: ${asString(item.hrdcorp_approval_no)}`);
    }
    const description = cleanText(item.description, 500);
    if (description) {
      blocks.push('');
      blocks.push(description);
    }
    const contents = cleanText(item[contentsKey], 800);
    if (contents) {
      blocks.push('');
      blocks.push(contents);
    }
    blocks.push('');
  }
  return blocks;
}

export async function GET() {
  const generatedAt = new Date().toISOString();
  const base = SITE_URL.replace(/\/$/, '');

  let technical: Record<string, unknown>[] = [];
  let nonTechnical: Record<string, unknown>[] = [];
  let consulting: Record<string, unknown>[] = [];
  let newsBlocks: string[] = [];

  try {
    const [techRes, nonTechRes, consultingRes, news] = await Promise.all([
      listCatalogRecords('technical_trainings', 'true', null, { locality: 'local' }),
      listCatalogRecords('non_technical_trainings', 'true', null, { locality: 'local' }),
      listCatalogRecords('consulting_services', 'true', null),
      listNews({ status: 'true' }),
    ]);

    technical = (techRes.data ?? []) as Record<string, unknown>[];
    nonTechnical = (nonTechRes.data ?? []) as Record<string, unknown>[];
    consulting = (consultingRes.data ?? []) as Record<string, unknown>[];

    newsBlocks = news.flatMap((post) => [
      `### ${post.title}`,
      '',
      `- URL: ${absolute(`/news/${post.slug}`)}`,
      post.summary ? '' : null,
      post.summary || null,
      '',
    ].filter((line): line is string => line !== null));
  } catch {
    // Keep shell content even if catalogue queries fail.
  }

  const body = [
    '# KMTCS full catalogue (Markdown)',
    '',
    `Compact agent index: ${base}/llms.txt`,
    '',
    '## When to use',
    '',
    'HRDCorp-claimable technical or management training in Malaysia; in-house corporate training; ISO/quality/management consulting; course dates, fees, venues; quotes and registration via /contact, info@kmtcs.com.my, or +60-12-212-5360.',
    '',
    ...catalogSection(
      'Technical trainings',
      technical,
      '/services/technical-trainings',
      'course_contents'
    ),
    ...catalogSection(
      'Non-technical trainings',
      nonTechnical,
      '/services/non-technical-trainings',
      'course_contents'
    ),
    ...catalogSection(
      'Consulting services',
      consulting,
      '/services/consulting',
      'service_contents'
    ),
    '## News',
    '',
    ...(newsBlocks.length ? newsBlocks : ['_None currently published._', '']),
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
