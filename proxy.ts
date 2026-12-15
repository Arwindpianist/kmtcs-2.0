import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PASS_HEADER = 'x-kmtcs-vary-pass';

/**
 * Prefer text/markdown when it outranks text/html in the Accept header
 * (higher q, or listed first when q values tie / are absent).
 */
export function prefersMarkdown(acceptHeader: string | null): boolean {
  if (!acceptHeader) return false;

  const parts = acceptHeader.split(',').map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) return false;

  let bestMarkdown = -1;
  let bestHtml = -1;

  for (let i = 0; i < parts.length; i += 1) {
    const [typeMedia, ...params] = parts[i].split(';').map((s) => s.trim());
    const media = typeMedia.toLowerCase();
    const qParam = params.find((p) => p.startsWith('q='));
    const q = qParam ? Number.parseFloat(qParam.slice(2)) : 1;
    if (Number.isNaN(q) || q <= 0) continue;

    const score = q - i * 1e-6;

    if (media === 'text/markdown') bestMarkdown = Math.max(bestMarkdown, score);
    if (media === 'text/html' || media === 'application/xhtml+xml') {
      bestHtml = Math.max(bestHtml, score);
    }
  }

  if (bestMarkdown < 0) return false;
  if (bestHtml < 0) return true;
  return bestMarkdown >= bestHtml;
}

function ensureVaryAccept(headers: Headers): void {
  const existing = headers.get('Vary') ?? '';
  const tokens = existing
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
  if (!tokens.some((t) => t.toLowerCase() === 'accept')) {
    headers.set('Vary', tokens.length ? `${existing}, Accept` : 'Accept');
  }
}

function withVaryAccept(response: NextResponse): NextResponse {
  ensureVaryAccept(response.headers);
  return response;
}

/**
 * Next overwrites middleware Vary on App Router HTML responses. Rewrap the
 * upstream HTML once (guarded by PASS_HEADER) so Accept survives.
 */
async function htmlWithVaryAccept(request: NextRequest): Promise<NextResponse> {
  const url = request.nextUrl.clone();
  const headers = new Headers(request.headers);
  headers.set(PASS_HEADER, '1');
  // Avoid dealing with compressed bodies when re-wrapping.
  headers.delete('accept-encoding');

  const upstream = await fetch(url, {
    method: request.method,
    headers,
    redirect: 'manual',
  });

  const responseHeaders = new Headers(upstream.headers);
  responseHeaders.delete('content-encoding');
  responseHeaders.delete('content-length');
  ensureVaryAccept(responseHeaders);

  return new NextResponse(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Internal pass-through used by htmlWithVaryAccept to avoid a loop.
  if (request.headers.get(PASS_HEADER) === '1') {
    return NextResponse.next();
  }

  // Never negotiate on API, Next internals, or files with extensions (assets).
  if (
    pathname.startsWith('/api') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/md') ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml' ||
    pathname === '/llms.txt' ||
    pathname === '/llms-full.txt' ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  if (prefersMarkdown(request.headers.get('accept'))) {
    const url = request.nextUrl.clone();
    const suffix = pathname === '/' ? '' : pathname;
    url.pathname = `/md${suffix}`;
    return withVaryAccept(NextResponse.rewrite(url));
  }

  // Homepage is the acceptmarkdown.com / Is Agentic negotiation target.
  if (pathname === '/') {
    return htmlWithVaryAccept(request);
  }

  return withVaryAccept(NextResponse.next());
}

export const config = {
  matcher: [
    '/',
    /*
     * Match all paths except Next internals and common static file extensions.
     * Homepage is listed explicitly because the catch-all often skips `/`.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|xml|json)$).*)',
  ],
};
