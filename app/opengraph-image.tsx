import { ImageResponse } from 'next/og';
import { CARD, ShareCard, loadShareFonts, loadSharePhoto, shareWords } from '@/lib/share-card';
import { PERSON } from '@/lib/site';
import { getSettings, getVisibleContent } from '@/lib/site-data';

export const revalidate = 300;
export const alt = `${PERSON.name}, portfolio`;
export const size = CARD;
export const contentType = 'image/png';

/**
 * The picture that LinkedIn, X and chat apps show for a link to this site.
 * `lib/share-card.tsx` holds the design and its rules.
 */
export default async function Image() {
  const [settings, content] = await Promise.all([getSettings(), getVisibleContent()]);
  const words = shareWords(settings, content.hero);
  const [fonts, photo] = await Promise.all([loadShareFonts(), loadSharePhoto(words.photoUrl)]);
  return new ImageResponse(<ShareCard words={words} photo={photo} />, { ...size, fonts });
}
