import { after } from 'next/server';
import { validSiteId } from '@/lib/seo/site-ids';
import { SITE_URL } from '@/lib/site';

/**
 * IndexNow (https://www.indexnow.org): tells Bing, Yandex, Seznam, Naver and
 * other participating engines that a URL changed, so a CMS edit is recrawled
 * in minutes instead of whenever the crawler next comes round. Bing shares
 * IndexNow pings with Copilot and the other Microsoft surfaces.
 *
 * A CMS save reports every page of the sitemap, not only the home page.
 *
 * Off unless a key is saved in Settings or INDEXNOW_KEY is set. The key is
 * published at /indexnow.txt, which is passed as keyLocation so it can live
 * outside the site root. It is not a secret: its job is to be public.
 */
export function pickIndexNowKey(saved: unknown, env: unknown = process.env.INDEXNOW_KEY): string | null {
  return validSiteId('indexnow_key', saved) || validSiteId('indexnow_key', env) || null;
}

export async function indexNowKey(): Promise<string | null> {
  let saved: unknown;
  try {
    // Loaded here, not at the top: `lib/publish.ts` imports this file, and the
    // write routes that call it do not need the public reads.
    const { getSettings } = await import('@/lib/site-data');
    saved = (await getSettings()).indexnow_key;
  } catch {
    // No database: the env key still works.
  }
  return pickIndexNowKey(saved);
}

/**
 * The pages to report: the list of `/sitemap.xml`. One CMS save can change
 * several of them (the About text is on the home page and on `/resume`), and
 * the engines take one list for each call. The home page alone is the answer
 * when the list cannot be read.
 */
export async function indexNowUrls(): Promise<string[]> {
  try {
    // Loaded here for the same reason as the settings above.
    const { buildSitemap } = await import('@/lib/sitemap');
    const urls = (await buildSitemap()).map((entry) => entry.url);
    return urls.length ? urls : [SITE_URL];
  } catch {
    return [SITE_URL];
  }
}

export function buildIndexNowPayload(key: string, urls: string[] = [SITE_URL]) {
  return {
    host: new URL(SITE_URL).host,
    key,
    keyLocation: `${SITE_URL}/indexnow.txt`,
    urlList: urls,
  };
}

export async function pingIndexNow(urls?: string[]): Promise<boolean> {
  const key = await indexNowKey();
  // Only production should claim the live URL changed.
  if (!key || (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production')) return false;
  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(buildIndexNowPayload(key, urls ?? (await indexNowUrls()))),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch (error) {
    console.warn('IndexNow ping failed', error);
    return false;
  }
}

/** Ping after the response is sent, so a save never waits on a third party. */
export function schedulePublicContentChanged(): void {
  try {
    after(() => pingIndexNow().then(() => undefined));
  } catch {
    // Outside a request scope (e.g. tests): nothing to schedule.
  }
}
