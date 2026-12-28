import { revalidatePath } from 'next/cache';
import { schedulePublicContentChanged } from '@/lib/seo/indexnow';

/** Everything rendered from CMS content and cached at the edge. */
export const PUBLIC_PATHS = [
  '/',
  '/faq',
  '/faq.md',
  '/resume',
  '/resume.md',
  '/llms.txt',
  '/llms-full.txt',
  '/resume.json',
  '/feed.xml',
  '/sitemap.xml',
  '/opengraph-image',
];

/**
 * Call after every CMS write that changes what a visitor can see.
 *
 * Public pages are cached, so without this an edit would take up to five
 * minutes to appear. It drops the cached copies and tells IndexNow.
 */
export function publicContentChanged(): void {
  for (const path of PUBLIC_PATHS) revalidatePath(path);
  revalidatePath('/work/[slug]', 'page');
  schedulePublicContentChanged();
}
