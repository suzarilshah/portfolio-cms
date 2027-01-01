import { createHash } from 'node:crypto';
import type { Metadata } from 'next';
import { CARD, EYEBROW_MAX, SHARE_PHOTO_CROP, shareWords, shownCredentials, type ShareWords } from '@/lib/share-card';
import { PERSON, SITE_URL } from '@/lib/site';
import { getSettings, getVisibleContent } from '@/lib/site-data';

/**
 * The share tags of each public page: what LinkedIn, X, Bluesky, Threads and
 * Facebook read to make the card for a link.
 *
 * A page that sets `openGraph` or `twitter` replaces the whole block of the
 * layout. The resume and the questions page once set `openGraph` alone: they
 * lost the size of the picture and the name of the site, and X showed the title
 * of the home page for them. So each page takes both blocks from `shareTags`.
 */

/** Add 1 when the drawing in `lib/share-card.tsx` changes. */
export const CARD_DESIGN = 2;

/**
 * A short mark of what the card shows. It goes into the address of the
 * picture. An app keeps a picture under its address, and X, Bluesky and
 * Threads give no way to refresh one. A new card gets a new address, so each
 * app fetches it at its next read of the page.
 */
export function shareVersion(words: ShareWords, design: number = CARD_DESIGN): string {
  const shown = [design, SHARE_PHOTO_CROP, words.credentials, words.name, words.role, words.roleSize, words.button, words.photoUrl];
  return createHash('sha256').update(JSON.stringify(shown)).digest('hex').slice(0, 10);
}

/** The card in words, for a reader who cannot see it. */
export function shareAlt(words: ShareWords): string {
  const credentials = shownCredentials(words.credentials, words.photoUrl ? EYEBROW_MAX.photo : EYEBROW_MAX.plain);
  const who = [words.name, words.role].filter(Boolean).join(', ');
  return [who, credentials.join(', ')].filter(Boolean).map((part) => `${part}.`).join(' ');
}

export function sharePicture(words: ShareWords) {
  return {
    url: `${SITE_URL}/opengraph-image?v=${shareVersion(words)}`,
    width: CARD.width,
    height: CARD.height,
    type: 'image/png',
    alt: shareAlt(words),
  };
}

/** The words of the card as they are saved now. */
export async function loadShareWords(): Promise<ShareWords> {
  const [settings, content] = await Promise.all([getSettings(), getVisibleContent()]);
  return shareWords(settings, content.hero);
}

interface ShareTagsInput {
  words: ShareWords;
  title: string;
  description: string;
  url: string;
  type: 'website' | 'profile' | 'article';
  /** The picture of this page, for a page that has one. Without it: the card. */
  picture?: { url: string; alt: string };
}

export function shareTags({ words, title, description, url, type, picture }: ShareTagsInput) {
  const card = sharePicture(words);
  return {
    openGraph: {
      title,
      description,
      url,
      siteName: PERSON.name,
      locale: 'en_US',
      type,
      images: [picture ?? card],
    } as NonNullable<Metadata['openGraph']>,
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      site: PERSON.twitter,
      creator: PERSON.twitter,
      images: [picture ?? { url: card.url, alt: card.alt }],
    } as NonNullable<Metadata['twitter']>,
  };
}
