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
  const types = accept.toLowerCase().split(',').map((t) => t.trim().split(';')[0]);
  const md = types.indexOf('text/markdown');
  if (md === -1) return false;
  const html = types.indexOf('text/html');
  return html === -1 || md < html;
}

/** Pages that also exist as markdown. */
const MARKDOWN_TWINS: Record<string, string> = { '/': '/llms-full.txt', '/faq': '/faq.md' };

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const twin = MARKDOWN_TWINS[pathname];
  if (twin && request.method === 'GET' && wantsMarkdown(request.headers.get('accept'))) {
    const rewritten = NextResponse.rewrite(new URL(twin, request.url));
    rewritten.headers.set('Vary', 'Accept');
    return rewritten;
  }

  // The global API budget. Page routes and Stack Auth are exempt.
  if (shouldRateLimit(pathname)) {
    const result = apiRateLimiter.check(getClientIdentifier(request));
    if (!result.allowed) return createRateLimitResponse(result.resetTime);
  }

  const isApi = pathname.startsWith('/api/');
  const preflight = isApi && request.method === 'OPTIONS';
  const response = preflight ? new NextResponse(null, { status: 204 }) : NextResponse.next();

  addFullSecurityHeaders(response);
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
