import { NextRequest, NextResponse } from 'next/server';
import { addFullSecurityHeaders, addCORSHeaders } from '@/lib/security/headers';
import { getClientIdentifier, apiRateLimiter, createRateLimitResponse, shouldRateLimit } from '@/lib/security/rate-limiter';

/**
 * Agents that ask for markdown get markdown. Browsers always list text/html,
 * so they are never affected; a client must name text/markdown and prefer it
 * over HTML to be rewritten.
 */
export function wantsMarkdown(accept: string | null): boolean {
  if (!accept) return false;
  const types = accept
    .toLowerCase()
    .split(',')
    .map((entry, order) => {
      const [type, ...params] = entry.split(';').map((part) => part.trim());
      const quality = Number(params.find((param) => param.startsWith('q='))?.slice(2) ?? 1);
      return { type, order, quality: Number.isNaN(quality) ? 1 : quality };
    });
  const md = types.find(({ type }) => type === 'text/markdown');
  if (!md || md.quality === 0) return false;
  const html = types.find(({ type }) => type === 'text/html');
  if (!html) return true;
  return md.quality === html.quality ? md.order < html.order : md.quality > html.quality;
}

/** Pages that also exist as markdown. */
const MARKDOWN_TWINS: Record<string, string> = {
  '/': '/llms-full.txt',
  '/faq': '/faq.md',
  '/resume': '/resume.md',
};

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const twin = MARKDOWN_TWINS[pathname];
  if (twin && request.method === 'GET' && wantsMarkdown(request.headers.get('accept'))) {
    // No `Vary: Accept` here or on the HTML: Next replaces the header. Vercel
    // runs this before its cache, so each client still gets the right format.
    return NextResponse.rewrite(new URL(twin, request.url));
  }

  // The global API budget. Page routes and Stack Auth are exempt.
  if (shouldRateLimit(pathname)) {
    const result = apiRateLimiter.check(getClientIdentifier(request));
    if (!result.allowed) return createRateLimitResponse(result.resetTime);
  }

  const isApi = pathname.startsWith('/api/');
  const preflight = isApi && request.method === 'OPTIONS';
  const response = preflight ? new NextResponse(null, { status: 204 }) : NextResponse.next();

  // Stack Auth runs on these pages only. See withCSP.
  const hasStackAuth = /^\/(admin|handler)(\/|$)/.test(pathname);
  // Files are sent from the admin pages only: not from a public page, and not
  // from the sign-in page.
  const isAdmin = /^\/admin(\/|$)/.test(pathname);
  addFullSecurityHeaders(response, { allowEval: hasStackAuth ? true : undefined, allowUpload: isAdmin });
  if (isApi) addCORSHeaders(response, request.headers.get('origin'));
  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public (public files)
     */
    '/((?!_next/static|_next/image|favicon.ico|public).*)',
  ],
};
