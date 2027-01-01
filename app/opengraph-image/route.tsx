import { ImageResponse } from 'next/og';
import { CARD, ShareCard, loadShareFonts, loadSharePhoto, shareWords } from '@/lib/share-card';
import { getSettings, getVisibleContent } from '@/lib/site-data';

export const revalidate = 300;

/**
 * The picture that LinkedIn, X, Bluesky, Threads and Facebook show for a link
 * to this site. `lib/share-card.tsx` holds the design and its rules.
 *
 * A plain route, not the `opengraph-image` file of Next: that file writes its
 * own picture tag, with an address that changes only at a deploy. Here each
 * page writes the tag (`lib/share-meta.ts`), and the address changes with the
 * card. The route does not read the request, so the picture stays cached.
 */
export async function GET() {
  const [settings, content] = await Promise.all([getSettings(), getVisibleContent()]);
  const words = shareWords(settings, content.hero);
  const [fonts, photo] = await Promise.all([loadShareFonts(), loadSharePhoto(words.photoUrl)]);
  return new ImageResponse(<ShareCard words={words} photo={photo} />, {
    ...CARD,
    fonts,
    // The start value keeps a picture for a year. An address with no version
    // (an old post, a bookmark) must show the new card after an hour.
    headers: { 'cache-control': 'public, max-age=3600, no-transform' },
  });
}
