import type { MetadataRoute } from 'next';
import { projectPath } from '@/lib/projects';
import { SITE_URL } from '@/lib/site';
import { getLastModified, getProjects, getSettings, getVisibleContent } from '@/lib/site-data';

// The pages a search engine lists. `/sitemap.xml` shows this list, and IndexNow
// gets the same one after a CMS save, so the two cannot disagree.
//
// Search engines drop `#fragment` URLs, so sections are not listed: they would
// only be duplicates of the home page. `lastModified` is the latest CMS edit,
// and is left out when unknown rather than claimed to be now.

/** Undefined for a date that cannot be read: one bad row must not break the file. */
const savedAt = (value: unknown) => {
  const date = new Date(value as string);
  return value && Number.isFinite(date.getTime()) ? date : undefined;
};

export async function buildSitemap(): Promise<MetadataRoute.Sitemap> {
  const [lastModified, settings, content, projects] = await Promise.all([
    getLastModified(),
    getSettings(),
    getVisibleContent(),
    getProjects(),
  ]);
  const work = content.projects ? projects : [];
  const pictures = (urls: unknown[]) =>
    urls
      .filter((url): url is string => typeof url === 'string' && /^https:\/\//.test(url))
      .map((url) => url.replace(/&/g, '&amp;'));

  return [
    {
      url: SITE_URL,
      lastModified,
      changeFrequency: 'weekly',
      priority: 1,
      images: pictures([settings.profile_photo_url, ...work.map((project) => project.thumbnail_url)]),
    },
    // Second in the file and second in weight: the page a recruiter needs.
    { url: `${SITE_URL}/resume`, lastModified, changeFrequency: 'weekly', priority: 0.9 },
    ...work.map((project) => ({
      url: SITE_URL + projectPath(project),
      lastModified: savedAt(project.updated_at) ?? lastModified,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
      images: pictures([project.thumbnail_url || project.snapshot_url]),
    })),
    { url: `${SITE_URL}/faq`, lastModified, changeFrequency: 'monthly', priority: 0.6 },
  ];
}
