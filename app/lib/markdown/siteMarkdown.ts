import {
  getCatalogRecordById,
  listCatalogRecords,
} from '@/app/lib/db/catalogRepository';
import { listNews, getNewsBySlug } from '@/app/lib/db/newsRepository';
import { runNeonQuery } from '@/app/lib/db/neon';
import { courseContentsToPlainText } from '@/app/lib/courseContents';

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.SITE_URL ||
  'https://www.kmtcs.com.my'
).replace(/\/$/, '');

function asString(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function cleanText(value: unknown, maxLength = 400): string {
  const text = asString(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

function link(title: string, path: string): string {
  return `- [${title}](${SITE_URL}${path.startsWith('/') ? path : `/${path}`})`;
}

function section(title: string, body: string[]): string {
  return [`## ${title}`, '', ...body, ''].join('\n');
}

const NOT_FOUND_MARKDOWN = [
  '# Page not found',
  '',
  'The requested page does not exist on KM Training & Consulting Services (KMTCS).',
  '',
  'Try one of these:',
  '',
  link('Home', '/'),
  link('Sitemap', '/sitemap.xml'),
  link('Agent guide (llms.txt)', '/llms.txt'),
  '',
].join('\n');

export function notFoundMarkdown(): string {
  return NOT_FOUND_MARKDOWN;
}

async function listActiveConsultants() {
  const result = await runNeonQuery<Record<string, unknown>>(
    'SELECT * FROM consultants ORDER BY created_at DESC'
  );
  return (result.rows ?? [])
    .filter((row) => row.status === true || row.status === 'true' || row.status === 1)
    .sort((a, b) => asString(a.name).localeCompare(asString(b.name)));
}

async function homeMarkdown(): Promise<string> {
  const [technical, nonTechnical, consulting] = await Promise.all([
    listCatalogRecords('technical_trainings', 'true', '6', { locality: 'local' }),
    listCatalogRecords('non_technical_trainings', 'true', '6', { locality: 'local' }),
    listCatalogRecords('consulting_services', 'true', '6'),
  ]);

  const featured = [
    ...((technical.data ?? []) as Record<string, unknown>[]).map((item) =>
      link(asString(item.title), `/services/technical-trainings/${asString(item.id)}`)
    ),
    ...((nonTechnical.data ?? []) as Record<string, unknown>[]).map((item) =>
      link(asString(item.title), `/services/non-technical-trainings/${asString(item.id)}`)
    ),
    ...((consulting.data ?? []) as Record<string, unknown>[]).map((item) =>
      link(asString(item.title), `/services/consulting/${asString(item.id)}`)
    ),
  ].filter((line) => !line.includes('[]('));

  return [
    '# KM Training & Consulting Services (KMTCS)',
    '',
    'Malaysia training and consulting provider (est. 1994). HRDCorp, SMECorp, MOF, and SSM accredited. Business registration SA0571127-K.',
    '',
    'Trusted partner for engineering, management, and IT training for corporate and government clients.',
    '',
    section('Key pages', [
      link('Services', '/services'),
      link('Technical trainings', '/services/technical-trainings'),
      link('Non-technical trainings', '/services/non-technical-trainings'),
      link('Consulting', '/services/consulting'),
      link('Consultants', '/consultants'),
      link('Training calendar', '/calendar'),
      link('News', '/news'),
      link('About', '/about'),
      link('Contact / request a quote', '/contact'),
      link('Agent instructions', '/llms.txt'),
    ]),
    section('Featured catalogue', featured.length ? featured : ['_Browse the services pages for the current catalogue._']),
    '## Contact',
    '',
    '- Phone: +60-12-212-5360',
    '- Mobile: +60-10-217-5360',
    '- Email: info@kmtcs.com.my',
    '',
  ].join('\n');
}

async function aboutMarkdown(): Promise<string> {
  return [
    '# About KMTCS',
    '',
    'KM Training and Consulting Services (KMTCS) provides engineering, management, and IT consulting and training for private and public enterprises in Malaysia.',
    '',
    'Founded in 1994. Business registration SA0571127-K. Accredited with HRDCorp, SMECorp, MOF, and SSM.',
    '',
    'Approach: scientific thinking and data-driven decision-making; coaching clients to optimize processes with modern tools.',
    '',
    section('Links', [link('Services', '/services'), link('Contact', '/contact'), link('Home', '/')]),
  ].join('\n');
}

async function contactMarkdown(): Promise<string> {
  return [
    '# Contact KMTCS',
    '',
    'Request a quote, check course dates, or ask about in-house corporate training and consulting.',
    '',
    '## How to enquire',
    '',
    '1. Use the contact form: ' + `${SITE_URL}/contact`,
    '2. Email info@kmtcs.com.my',
    '3. Call +60-12-212-5360 or +60-10-217-5360',
    '',
    'Include: organisation name, course or service of interest, preferred dates, number of participants, and whether you need HRDCorp claimable training.',
    '',
    '## Address',
    '',
    'D5-10-3A Evergreen Park Scot Pine, Persiaran SL 1, Bandar Sungai Long, 43000 Kajang, Selangor, Malaysia',
    '',
  ].join('\n');
}

async function servicesOverviewMarkdown(): Promise<string> {
  return [
    '# KMTCS Services',
    '',
    'Three service lines: technical training, non-technical / management training, and consulting.',
    '',
    section('Browse', [
      link('Technical trainings', '/services/technical-trainings'),
      link('Non-technical trainings', '/services/non-technical-trainings'),
      link('Consulting services', '/services/consulting'),
      link('Request a quote', '/contact'),
    ]),
  ].join('\n');
}

async function catalogListMarkdown(
  title: string,
  intro: string,
  table: 'technical_trainings' | 'non_technical_trainings' | 'consulting_services',
  pathPrefix: string
): Promise<string> {
  const { data } = await listCatalogRecords(
    table,
    'true',
    null,
    table === 'consulting_services' ? undefined : { locality: 'local' }
  );
  const lines = ((data ?? []) as Record<string, unknown>[])
    .map((item) => {
      const id = asString(item.id).trim();
      const itemTitle = asString(item.title).trim();
      if (!id || !itemTitle) return null;
      const note = cleanText(item.description, 140);
      return `- [${itemTitle}](${SITE_URL}${pathPrefix}/${id})${note ? `: ${note}` : ''}`;
    })
    .filter((line): line is string => Boolean(line));

  return [
    `# ${title}`,
    '',
    intro,
    '',
    section('Catalogue', lines.length ? lines : ['_None currently published._']),
    section('Next steps', [link('Request a quote', '/contact'), link('Training calendar', '/calendar')]),
  ].join('\n');
}

async function catalogDetailMarkdown(
  table: 'technical_trainings' | 'non_technical_trainings' | 'consulting_services',
  id: string,
  kind: 'Course' | 'Service'
): Promise<string | null> {
  const { data, error } = await getCatalogRecordById(table, id);
  if (error || !data) return null;
  if (
    (table === 'technical_trainings' || table === 'non_technical_trainings') &&
    data.enable_local === false
  ) {
    return null;
  }

  const title = asString(data.title).trim() || kind;
  const path =
    table === 'technical_trainings'
      ? `/services/technical-trainings/${id}`
      : table === 'non_technical_trainings'
        ? `/services/non-technical-trainings/${id}`
        : `/services/consulting/${id}`;

  const objectives = Array.isArray(data.objectives)
    ? data.objectives.map((o) => `- ${asString(o)}`).filter((l) => l.length > 2)
    : [];

  return [
    `# ${title}`,
    '',
    cleanText(data.description, 800) || `${kind} from KMTCS.`,
    '',
    '## Key facts',
    '',
    `- Duration: ${asString(data.duration) || 'See enquiry'}`,
    `- Fee: ${data.price == null || data.price === '' ? 'Request a quote' : `MYR ${asString(data.price)}`}`,
    data.hrdcorp_approval_no ? `- HRDCorp approval: ${asString(data.hrdcorp_approval_no)}` : null,
    data.certification ? `- Certification: ${asString(data.certification)}` : null,
    data.target_audience ? `- Target audience: ${cleanText(data.target_audience, 240)}` : null,
    '',
    objectives.length ? ['## Objectives', '', ...objectives, ''].join('\n') : '',
    data.course_contents || data.service_contents
      ? [
          '## Contents',
          '',
          cleanText(
            courseContentsToPlainText(String(data.course_contents || data.service_contents || '')),
            1200
          ),
          '',
        ].join('\n')
      : '',
    section('Enquire', [
      link('Contact form', '/contact'),
      `- Email: info@kmtcs.com.my`,
      `- Phone: +60-12-212-5360`,
      link('Canonical page', path),
    ]),
  ]
    .filter((block) => block !== null && block !== '')
    .join('\n');
}

async function consultantsMarkdown(): Promise<string> {
  const consultants = await listActiveConsultants();
  const lines = consultants.map((c) => {
    const name = asString(c.name);
    const role = asString(c.role);
    const bio = cleanText(c.short_bio || c.full_bio, 220);
    return `### ${name}\n\n- Role: ${role}\n- ${bio}\n`;
  });

  return [
    '# Our Expert Consultants',
    '',
    'Meet KMTCS consultants who deliver technical training, management programmes, and consulting engagements in Malaysia.',
    '',
    lines.length ? lines.join('\n') : '_No consultants currently published._',
    '',
    section('Links', [link('Services', '/services'), link('Contact', '/contact')]),
  ].join('\n');
}

async function newsListMarkdown(): Promise<string> {
  const posts = await listNews({ status: 'true' });
  const lines = posts.map((post) => {
    const note = cleanText(post.summary, 160);
    return `- [${post.title}](${SITE_URL}/news/${post.slug})${note ? `: ${note}` : ''}`;
  });

  return [
    '# KMTCS News',
    '',
    'Company news and updates from KM Training & Consulting Services.',
    '',
    section('Articles', lines.length ? lines : ['_No published articles._']),
  ].join('\n');
}

async function newsDetailMarkdown(slug: string): Promise<string | null> {
  const post = await getNewsBySlug(slug, true);
  if (!post) return null;

  const body = (post.content_blocks ?? [])
    .map((block) => {
      if (block.type === 'heading') return `## ${block.text}`;
      if (block.type === 'paragraph') return block.text;
      if (block.type === 'image') return block.caption ? `![${block.caption}](${block.url})` : `![](${block.url})`;
      return '';
    })
    .filter(Boolean);

  return [
    `# ${post.title}`,
    '',
    post.summary,
    '',
    post.published_at ? `Published: ${post.published_at}` : '',
    '',
    ...body,
    '',
    section('Links', [link('All news', '/news'), link('Home', '/')]),
  ]
    .filter((line) => line !== '')
    .join('\n');
}

async function successMarkdown(): Promise<string> {
  return [
    '# Payment Successful',
    '',
    'Thank you for your purchase with KM Training & Consulting Services (KMTCS).',
    '',
    'If you completed checkout, a confirmation email will be sent to the address used during payment. For invoices, receipts, or training registration questions, contact info@kmtcs.com.my or call +60-12-212-5360.',
    '',
    section('Helpful links', [
      link('Home', '/'),
      link('Services', '/services'),
      link('Contact', '/contact'),
      link('Training calendar', '/calendar'),
    ]),
  ].join('\n');
}

async function calendarMarkdown(): Promise<string> {
  return [
    '# Training Calendar',
    '',
    'View upcoming KMTCS training dates and venues. For the live calendar UI open the HTML page; to request a private run or check HRDCorp claimability, use the contact form.',
    '',
    section('Links', [
      link('Calendar (HTML)', '/calendar'),
      link('Technical trainings', '/services/technical-trainings'),
      link('Non-technical trainings', '/services/non-technical-trainings'),
      link('Request a quote', '/contact'),
    ]),
  ].join('\n');
}

/**
 * Build Markdown for a public path (no leading slash). Empty string = homepage.
 * Returns null when the path is unknown (caller should 404).
 */
export async function buildMarkdownForPath(pathSegments: string[]): Promise<string | null> {
  const path = pathSegments.filter(Boolean).join('/');

  try {
    if (!path) return homeMarkdown();
    if (path === 'about') return aboutMarkdown();
    if (path === 'contact') return contactMarkdown();
    if (path === 'services') return servicesOverviewMarkdown();
    if (path === 'services/technical-trainings') {
      return catalogListMarkdown(
        'Technical Training Programs',
        'HRDCorp-oriented technical and engineering training for Malaysian teams.',
        'technical_trainings',
        '/services/technical-trainings'
      );
    }
    if (path === 'services/non-technical-trainings') {
      return catalogListMarkdown(
        'Non-Technical Training Programs',
        'Management and soft-skills training programmes from KMTCS.',
        'non_technical_trainings',
        '/services/non-technical-trainings'
      );
    }
    if (path === 'services/consulting') {
      return catalogListMarkdown(
        'Consulting Services',
        'ISO, quality, and management consulting engagements.',
        'consulting_services',
        '/services/consulting'
      );
    }

    const techMatch = path.match(/^services\/technical-trainings\/([^/]+)$/);
    if (techMatch) return catalogDetailMarkdown('technical_trainings', techMatch[1], 'Course');

    const nonTechMatch = path.match(/^services\/non-technical-trainings\/([^/]+)$/);
    if (nonTechMatch) {
      return catalogDetailMarkdown('non_technical_trainings', nonTechMatch[1], 'Course');
    }

    const consultingMatch = path.match(/^services\/consulting\/([^/]+)$/);
    if (consultingMatch) {
      return catalogDetailMarkdown('consulting_services', consultingMatch[1], 'Service');
    }

    if (path === 'consultants') return consultantsMarkdown();
    if (path === 'success') return successMarkdown();
    if (path === 'calendar') return calendarMarkdown();
    if (path === 'news') return newsListMarkdown();

    const newsMatch = path.match(/^news\/([^/]+)$/);
    if (newsMatch) return newsDetailMarkdown(newsMatch[1]);

    return null;
  } catch {
    return null;
  }
}
