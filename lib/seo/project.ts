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
        description: projectDescription(project),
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

const DESCRIPTION_TARGET = 150;
const DESCRIPTION_MAX = 160;

function listOf(words: string[]): string {
  return words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words.join('');
}

/**
 * The search-result text for a project page. Bing asks for 150 to 160
 * characters and reports a shorter text as an error, and a tagline is shorter.
 * So the saved year, the author and the saved tools complete it, as far as
 * 160 characters allow.
 */
export function projectDescription(project: ProjectRow): string {
  const tagline = project.tagline?.replace(/\s+/g, ' ').trim();
  if (!tagline) {
    const challenge = project.challenge?.replace(/\s+/g, ' ').trim();
    if (!challenge) return `${project.title}, a project by ${PERSON.name}.`;
    if (challenge.length <= DESCRIPTION_MAX) return challenge;
    const room = challenge.slice(0, DESCRIPTION_MAX - 1);
    return `${room.slice(0, room.lastIndexOf(' ')).replace(/[\s,;:]+$/, '')}…`;
  }
  if (tagline.length >= DESCRIPTION_TARGET) return tagline;

  const start = /[.!?…]$/.test(tagline) ? tagline : `${tagline}.`;
  const credit = `A ${project.year ? `${project.year} ` : ''}project by ${PERSON.name}`;
  // The longest ending that fits comes first.
  const endings = [
    ...project.technologies.map((_, index, all) => `${credit}, built with ${listOf(all.slice(0, all.length - index))}.`),
    `${credit}.`,
    `By ${PERSON.name}.`,
  ];
  const ending = endings.find((text) => start.length + 1 + text.length <= DESCRIPTION_MAX);
  return ending ? `${start} ${ending}` : tagline;
}
