import type { MetadataRoute } from 'next';
import { buildSitemap } from '@/lib/sitemap';

// The list is in `lib/sitemap.ts`, because IndexNow sends the same one.
export const revalidate = 300;

export default function sitemap(): Promise<MetadataRoute.Sitemap> {
  return buildSitemap();
}
