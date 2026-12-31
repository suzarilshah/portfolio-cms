import { DEFAULT_HERO, type HeroContent } from '@/app/components/HeroSection';

/**
 * Saved hero content in the shape that the editor shows.
 *
 * Old rows hold the strapline in `tagline`. The editor shows one strapline
 * field, so the text moves to `subheadline`, in the order the page reads them.
 * A `tagline` left beside it would be saved where the owner cannot see it.
 * An emptied strapline stays empty: the standard one is for a row with none.
 */
export function heroForEditor({ tagline, ...content }: HeroContent): HeroContent {
  return { ...content, subheadline: content.subheadline ?? tagline ?? DEFAULT_HERO.subheadline };
}
