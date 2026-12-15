import {
  buildMarkdownForPath,
  notFoundMarkdown,
} from '@/app/lib/markdown/siteMarkdown';

export const revalidate = 3600;

const markdownHeaders = {
  'Content-Type': 'text/markdown; charset=utf-8',
  Vary: 'Accept',
  'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
};

type RouteParams = { params: Promise<{ path?: string[] }> };

export async function GET(_request: Request, { params }: RouteParams) {
  const { path = [] } = await params;
  const markdown = await buildMarkdownForPath(path);

  if (!markdown) {
    return new Response(notFoundMarkdown(), {
      status: 404,
      headers: markdownHeaders,
    });
  }

  return new Response(markdown, {
    status: 200,
    headers: markdownHeaders,
  });
}
