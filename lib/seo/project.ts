import { projectPath, type ProjectRow } from '@/lib/projects';
import { LD_IDS, PERSON, SITE_URL } from '@/lib/site';

/** A project page for search engines: the work, its author, and where the page sits. */
export function projectJsonLd(project: ProjectRow) {
  const url = SITE_URL + projectPath(project);
  const live = project.project_url || project.link;
  const image = project.thumbnail_url || project.snapshot_url;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CreativeWork',
        '@id': `${url}#work`,
        name: project.title,
        url,
        mainEntityOfPage: url,
        description: project.tagline || undefined,
        abstract: project.solution || undefined,
        image: image || undefined,
        sameAs: live || undefined,
        dateCreated: project.year || undefined,
        keywords: project.technologies.join(', ') || undefined,
        inLanguage: 'en',
        author: { '@id': LD_IDS.person },
        creator: { '@id': LD_IDS.person },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: PERSON.name, item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: project.title, item: url },
        ],
      },
    ],
  };
}
