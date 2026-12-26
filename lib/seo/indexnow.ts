import { after } from 'next/server';
import { SITE_URL } from '@/lib/site';

/**
 * IndexNow (https://www.indexnow.org): tells Bing, Yandex, Seznam, Naver and
 * other participating engines that a URL changed, so a CMS edit is recrawled
 * in minutes instead of whenever the crawler next comes round. Bing shares
 * IndexNow pings with Copilot and the other Microsoft surfaces.
 *
 * Off unless INDEXNOW_KEY is set. The key is published at /indexnow.txt,
 * which is passed as keyLocation so it can live outside the site root.
 */
const KEY_SHAPE = /^[a-zA-Z0-9-]{8,128}$/;

export function indexNowKey(): string | null {
  const key = process.env.INDEXNOW_KEY?.trim();
  return key && KEY_SHAPE.test(key) ? key : null;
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
  const key = indexNowKey();
  // Only production should claim the live URL changed.
  if (!key || (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production')) return false;
  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(buildIndexNowPayload(key, urls)),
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
