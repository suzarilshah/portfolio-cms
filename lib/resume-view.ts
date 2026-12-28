import { isActiveBadge, parseBadge } from '@/lib/badges';
import { stripHtml } from '@/lib/agent-content';
import { RESUME_PICKS, type ResumePick } from '@/lib/content/about';
import { displayPeriod } from '@/lib/dates';
import { allRoles, contactEmail, ownerName } from '@/lib/faq';
import { projectPath, type ProjectRow } from '@/lib/projects';
import { LD_IDS, PERSON, SITE_URL, mergeProfiles } from '@/lib/site';

const text = (value: unknown) => (typeof value === 'string' ? stripHtml(value) : '');
const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);
const words = (value: unknown) => list(value).map(text).filter(Boolean);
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

/** Articles shown before the link to the full list. Journal papers are never cut, and a target role can name an older article. */
export const RESUME_ARTICLES = 5;

export const RESUME_URL = `${SITE_URL}/resume`;

export type ResumeView = ReturnType<typeof buildResumeView>;

/** One version of the PDF, written by the owner for one target role. */
export type ResumeTarget = {
  id: string;
  label: string;
  headline: string;
  summary: string;
  skills: string[];
  certifications: string[];
  /** The jobs to show, with their text for this role. Undefined: each job, with its own text. */
  experience?: { company: string; bullets: string[] }[];
} & { [key in ResumePick]?: string[] };

/**
 * The resume versions saved in the CMS (`about.resume_targets`).
 *
 * A version words the experience for one target role and chooses what the PDF
 * shows. It cannot add a job, a certification, a project, a talk, a
 * publication or an award: `tailorResume` looks each one up in the view below.
 */
export function resumeTargets(content: Record<string, any>): ResumeTarget[] {
  const seen = new Set<string>();
  return list(content.about?.resume_targets)
    .map((item) => ({
      label: text(item?.label),
      headline: text(item?.headline),
      summary: text(item?.summary),
      skills: words(item?.skills),
      certifications: words(item?.certifications),
      experience: Array.isArray(item?.experience)
        ? list(item.experience).map((job) => ({ company: text(job?.company), bullets: words(job?.bullets) }))
        : undefined,
      ...(Object.fromEntries(
        RESUME_PICKS.filter((key) => Array.isArray(item?.[key])).map((key) => [key, words(item[key])])
      ) as { [key in ResumePick]?: string[] }),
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
    // `more`: an article after the first few. Only a target role that names it shows it.
    publications: [
      ...list(content.publications?.journals).map((item) => ({ item, more: false })),
      ...articles.map((item, index) => ({ item, more: index >= RESUME_ARTICLES })),
    ]
      .map(({ item, more }) => ({
        more,
        year: text(item?.date),
        title: text(item?.title),
        publisher: text(item?.publisher),
        url: text(item?.link),
      }))
      .filter((item) => item.title),
    moreArticles: Math.max(0, articles.length - RESUME_ARTICLES),
    talks: [...list(content.community?.communityEvents), ...list(content.community?.pastEvents)]
      .map((item) => ({
        title: text(item?.title),
        // The venue and the date follow it on one line.
        topic: text(item?.topic).replace(/\.$/, ''),
        venue: text(item?.venue),
        date: text(item?.date),
      }))
      .filter((item) => item.title),
    skills: words(content.about?.skills),
    targets: resumeTargets(content),
    projects: (content.projects ? projects : []).map((project) => ({
      year: text(project.year),
      title: text(project.title),
      tagline: text(project.tagline),
      technologies: words(project.technologies),
      path: projectPath(project),
    })),
  };
}

/**
 * The window title of /resume. The name comes first: a search for the name
 * must find it at the start of the title. No role here, for the same reason as
 * in the root layout: it would stay after the owner changes jobs.
 */
export const resumeTitle = (name: string) => `${name} | Resume and CV`;

/** The page for search engines: a page about the person, under the home page. */
export function resumeJsonLd(name: string, dateModified?: string) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ProfilePage',
        '@id': LD_IDS.resumePage,
        url: RESUME_URL,
        name: resumeTitle(name),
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
