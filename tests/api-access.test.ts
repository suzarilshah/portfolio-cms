import { describe, expect, it } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { addCORSHeaders } from '@/lib/security/headers';
import { getClientIdentifier } from '@/lib/security/rate-limiter';
import { middleware } from '@/middleware';

const CMS = join(__dirname, '..', 'app', 'api', 'cms');

function routes(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return routes(full);
    return entry === 'route.ts' ? [full] : [];
  });
}

/**
 * The revision history and the raw section rows include drafts and hidden
 * content, and were once readable by anyone. No CMS read is public: the public
 * pages read through lib/site-data.ts, not through these routes.
 */
describe('CMS reads', () => {
  const PUBLIC_READS = new Set<string>();

  for (const file of routes(CMS)) {
    const name = relative(CMS, file);
    const source = readFileSync(file, 'utf8');
    const start = source.indexOf('export const GET');
    if (start === -1 || PUBLIC_READS.has(name)) continue;

    it(`${name} GET requires the owner`, () => {
      const next = source.indexOf('export const', start + 1);
      const handler = source.slice(start, next === -1 ? undefined : next);
      expect(handler).toContain('requireAdmin: true');
    });
  }
});

/**
 * A layout does not guard the page under it. A server file in the admin area
 * that reads the database must check the session itself.
 */
describe('admin pages that read the database', () => {
  const ADMIN = join(__dirname, '..', 'app', 'admin');
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((entry) => {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) return files(full);
      return /\.tsx?$/.test(entry) ? [full] : [];
    });

  for (const file of files(ADMIN)) {
    const source = readFileSync(file, 'utf8');
    if (!/from ["']@\/lib\/(db|security\/database)["']/.test(source)) continue;

    it(`${relative(ADMIN, file)} checks the session before it reads`, () => {
      expect(source).toContain('getAdminSession()');
    });
  }
});

describe('CORS', () => {
  const allowed = 'https://www.suzarilshah.uk';

  it('echoes a listed origin, and only that one', () => {
    const { headers } = addCORSHeaders(new NextResponse(null), allowed);
    expect(headers.get('Access-Control-Allow-Origin')).toBe(allowed);
    expect(headers.get('Vary')).toContain('Origin');
  });

  it('gives an unlisted origin nothing, credentials included', () => {
    for (const origin of ['https://evil.example', 'https://www.suzarilshah.uk.evil.example', null]) {
      const { headers } = addCORSHeaders(new NextResponse(null), origin);
      expect(headers.get('Access-Control-Allow-Origin')).toBeNull();
      expect(headers.get('Access-Control-Allow-Credentials')).toBeNull();
    }
  });

  it('answers a preflight with the CORS headers', () => {
    const response = middleware(
      new NextRequest(`${allowed}/api/blog`, { method: 'OPTIONS', headers: { origin: allowed } })
    );
    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(allowed);
  });
});

describe('rate limit identity', () => {
  const from = (headers: Record<string, string>) =>
    getClientIdentifier(new NextRequest('https://www.suzarilshah.uk/api/blog', { headers }));

  it('does not change with the User-Agent', () => {
    expect(from({ 'x-forwarded-for': '203.0.113.9', 'user-agent': 'a' })).toBe(
      from({ 'x-forwarded-for': '203.0.113.9', 'user-agent': 'b' })
    );
  });

  it('separates addresses', () => {
    expect(from({ 'x-forwarded-for': '203.0.113.9' })).not.toBe(from({ 'x-forwarded-for': '203.0.113.10' }));
  });
});
