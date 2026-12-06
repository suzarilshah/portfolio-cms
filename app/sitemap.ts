import { MetadataRoute } from 'next';
import { secureDb } from '@/lib/security/database';
import { SITE_URL } from '@/lib/site';

// The site is one page. Search engines drop `#fragment` URLs, so listing
// `/#about`, `/#project-8` and so on only produced duplicate entries that
// Search Console reports as errors. One canonical URL, with a truthful
// lastModified taken from the most recent CMS edit, is the correct sitemap.
export const dynamic = 'force-dynamic';

async function lastContentChange(): Promise<Date> {
  try {
    const rows = await secureDb.query(
      'SELECT GREATEST((SELECT MAX(updated_at) FROM content_sections), (SELECT MAX(updated_at) FROM projects)) AS last FROM site_settings WHERE id = $1',
      [1]
    );
    const last = rows?.[0]?.last;
    if (last) return new Date(last);
  } catch {
    // Fall through: a sitemap without a precise date beats a 500.
  }
  return new Date();
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = await lastContentChange();
  return [
    {
      url: SITE_URL,
      lastModified,
      changeFrequency: 'weekly',
      priority: 1,
    },
  ];
}
