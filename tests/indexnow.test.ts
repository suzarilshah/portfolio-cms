import { afterEach, describe, expect, it, vi } from 'vitest';

const data = vi.hoisted(() => ({ broken: false }));

vi.mock('@/lib/site-data', () => ({
  getSettings: async () => ({ indexnow_key: 'saved-key-12345' }),
  getVisibleContent: async () => {
    if (data.broken) throw new Error('no database');
    return { projects: {} };
  },
  getProjects: async () => [{ id: 7, title: 'Portal', updated_at: '2026-01-01' }],
  getLastModified: async () => new Date('2026-12-29T00:00:00Z'),
}));

import sitemap from '@/app/sitemap';
import { pingIndexNow } from '@/lib/seo/indexnow';
import { SITE_URL } from '@/lib/site';

/** Runs one ping and gives back what it sent, or null when it sent nothing. */
async function sent(urls?: string[]) {
  const fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  const ok = await pingIndexNow(urls);
  const call = fetchMock.mock.calls[0] as unknown as [string, { body: string }] | undefined;
  return { ok, body: call ? JSON.parse(call[1].body) : null };
}

afterEach(() => {
  data.broken = false;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('what a CMS save tells IndexNow', () => {
  it('names every page of the sitemap, not only the home page', async () => {
    const pages = (await sitemap()).map((entry) => entry.url);
    const { ok, body } = await sent();

    expect(ok).toBe(true);
    expect(body.urlList).toEqual(pages);
    expect(body.urlList).toContain(`${SITE_URL}/resume`);
    expect(body.urlList).toContain(`${SITE_URL}/faq`);
    expect(body.urlList.some((url: string) => url.startsWith(`${SITE_URL}/work/`))).toBe(true);
    expect(body.key).toBe('saved-key-12345');
    expect(body.keyLocation).toBe(`${SITE_URL}/indexnow.txt`);
  });

  it('sends a list that the caller gives, as given', async () => {
    const { body } = await sent([`${SITE_URL}/faq`]);
    expect(body.urlList).toEqual([`${SITE_URL}/faq`]);
  });

  it('still names the home page when the page list cannot be read', async () => {
    data.broken = true;
    const { ok, body } = await sent();
    expect(ok).toBe(true);
    expect(body.urlList).toEqual([SITE_URL]);
  });

  it('sends nothing from a preview deployment', async () => {
    vi.stubEnv('VERCEL_ENV', 'preview');
    const { ok, body } = await sent();
    expect(ok).toBe(false);
    expect(body).toBeNull();
  });
});
