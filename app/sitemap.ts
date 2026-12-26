import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';
import { getLastModified, getProjects, getSettings, getVisibleContent } from '@/lib/site-data';

// Search engines drop `#fragment` URLs, so sections are not listed: they would
// only be duplicates of the home page. `lastModified` is the latest CMS edit,
// and is left out when unknown rather than claimed to be now.
export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [lastModified, settings, content, projects] = await Promise.all([
    getLastModified(),
    getSettings(),
    getVisibleContent(),
    getProjects(),
  ]);
  const images = [settings.profile_photo_url, ...(content.projects ? projects.map((p) => p.thumbnail_url) : [])]
    .filter((url): url is string => typeof url === 'string' && /^https:\/\//.test(url))
    .map((url) => url.replace(/&/g, '&amp;'));

  return [
    { url: SITE_URL, lastModified, changeFrequency: 'weekly', priority: 1, images },
    { url: `${SITE_URL}/faq`, lastModified, changeFrequency: 'monthly', priority: 0.6 },
  ];
}
