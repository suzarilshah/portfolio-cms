import { isActiveBadge, parseBadge } from '@/lib/badges';
import { stripHtml } from '@/lib/agent-content';
import { displayPeriod } from '@/lib/dates';
import { allRoles, contactEmail, ownerName } from '@/lib/faq';
import { projectPath, type ProjectRow } from '@/lib/projects';
import { LD_IDS, PERSON, SITE_URL, mergeProfiles } from '@/lib/site';

const text = (value: unknown) => (typeof value === 'string' ? stripHtml(value) : '');
const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);
const period = (value: unknown) => displayPeriod(text(value));

/**
 * The text under the name on /resume, and the summary in /resume.json.
 *
 * A resume summary that was never saved gives the biography. One that was saved
 * empty gives nothing: the owner cleared it.
 */
export function resumeSummary(settings: Record<string, any>, content: Record<string, any>): string {
  const own = content.about?.resume_summary;
  if (typeof own === 'string') return text(own);
  return text(content.about?.bio) || text(settings.seo_description);
}

/** Articles shown before the link to the full list. Journal papers are never cut. */
export const RESUME_ARTICLES = 5;

export const RESUME_URL = `${SITE_URL}/resume`;

export type ResumeView = ReturnType<typeof buildResumeView>;

/** One version of the PDF, written by the owner for one target role. */
export type ResumeTarget = { id: string; label: string; summary: string; skills: string[]; certifications: string[] };

/**
 * The resume versions saved in the CMS (`about.resume_targets`).
 *
 * A version never adds a fact. It gives the summary for one target role, the
 * skills to name first, and the certifications to put first.
 */
export function resumeTargets(content: Record<string, any>): ResumeTarget[] {
  const seen = new Set<string>();
  return list(content.about?.resume_targets)
    .map((item) => ({
      label: text(item?.label),
      summary: text(item?.summary),
      skills: list(item?.skills).map(text).filter(Boolean),
      certifications: list(item?.certifications).map(text).filter(Boolean),
    }))
    .filter((item) => item.label)
    .map((item) => {
      const base = item.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'version';
      let id = base;
      for (let n = 2; seen.has(id); n += 1) id = `${base}-${n}`;
      seen.add(id);
      return { id, ...item };
    });
}

/**
 * The words of /resume, as plain text.
 *
 * It reads the same rows as the home page and /resume.json, with the same
 * rules: a hidden section gives nothing, and an ended certification is left
 * out. Nothing here is a default: an empty CMS gives an empty resume.
 */
export function buildResumeView({
  settings,
  content,
  projects,
  badges,
}: {
  settings: Record<string, any>;
  content: Record<string, any>;
  projects: ProjectRow[];
  badges: { title?: unknown; badge_id?: string }[];
}) {
  const identity = settings.identity ?? {};
  const credentials = list(content.hero?.credentials).map((item) => text(item?.label));
  const articles = list(content.publications?.articles);

  return {
    name: ownerName(settings),
    role: [text(identity.job_title), text(identity.employer)].filter(Boolean).join(' at '),
    locality: text(identity.locality),
    credentials: credentials.filter(Boolean),
    facts: [text(identity.locality), ...credentials].filter(Boolean),
    summary: resumeSummary(settings, content),
    email: contactEmail(content),
    profiles: mergeProfiles(identity.same_as).map((url) => ({
      label: new URL(url).hostname.replace(/^www\./, ''),
      url,
    })),
    experience: allRoles(content)
      .map((role) => ({
        period: period(role?.period),
        role: text(role?.role),
        place: [text(role?.company), text(role?.location)].filter(Boolean).join(' · '),
        company: text(role?.company),
        location: text(role?.location),
        description: text(role?.description),
      }))
      .filter((role) => role.role || role.place),
    education: list(content.education?.items)
      .map((item) => ({
        period: period(item?.period),
        degree: text(item?.degree),
        place: [text(item?.institution), text(item?.specialization)].filter(Boolean).join(' · '),
      }))
      .filter((item) => item.degree || item.place),
    certifications: (content.awards ? badges : [])
      .filter((badge) => isActiveBadge(badge))
      .map((badge) => ({
        ...parseBadge(badge.title),
        url: badge.badge_id ? `https://www.credly.com/badges/${badge.badge_id}` : '',
      })),
    awards: list(content.awards?.items)
      .map((item) => ({
        title: text(item?.title),
        detail: [text(item?.issuer), text(item?.year)].filter(Boolean).join(', '),
      }))
      .filter((item) => item.title),
    publications: [...list(content.publications?.journals), ...articles.slice(0, RESUME_ARTICLES)]
      .map((item) => ({
        year: text(item?.date),
        title: text(item?.title),
        publisher: text(item?.publisher),
        url: text(item?.link),
      }))
      .filter((item) => item.title),
    moreArticles: Math.max(0, articles.length - RESUME_ARTICLES),
    skills: list(content.about?.skills).map(text).filter(Boolean),
    targets: resumeTargets(content),
    projects: (content.projects ? projects : []).map((project) => ({
      year: text(project.year),
      title: text(project.title),
      tagline: text(project.tagline),
      path: projectPath(project),
    })),
  };
}

/** The page for search engines: a page about the person, under the home page. */
export function resumeJsonLd(name: string, dateModified?: string) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ProfilePage',
        '@id': `${RESUME_URL}#webpage`,
        url: RESUME_URL,
        name: `Resume of ${name}`,
        inLanguage: 'en',
        dateModified,
        isPartOf: { '@id': LD_IDS.website },
        about: { '@id': LD_IDS.person },
        mainEntity: { '@id': LD_IDS.person },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: PERSON.name, item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Resume', item: RESUME_URL },
        ],
      },
    ],
  };
}
