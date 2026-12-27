import { parseBadge, activeCertifications } from '@/lib/badges';
import { resumeSummary } from '@/lib/resume-view';
import { stripHtml } from '@/lib/agent-content';
import { allRoles, contactEmail, isCurrent, ownerName } from '@/lib/faq';
import { SITE_URL } from '@/lib/site';
import type { ProjectRow } from '@/lib/projects';

const text = (value: unknown) => (typeof value === 'string' ? stripHtml(value) || undefined : undefined);
const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);

/** "2023 – 2024" → start and end years. JSON Resume accepts a bare year. */
export function yearRange(period: unknown): { startDate?: string; endDate?: string } {
  const years = String(period ?? '').match(/\b(19|20)\d{2}\b/g) ?? [];
  if (years.length === 0) return {};
  if (isCurrent({ period })) return { startDate: years[0] };
  return { startDate: years[0], endDate: years[years.length - 1] };
}

/** The CV in the JSON Resume format (https://jsonresume.org/schema). */
export function buildResume({
  settings,
  content,
  projects,
  badges,
  profiles,
  lastModified,
}: {
  settings: Record<string, any>;
  content: Record<string, any>;
  projects: ProjectRow[];
  badges: { title?: unknown; badge_id?: string }[];
  profiles: string[];
  lastModified?: Date;
}) {
  const identity = settings.identity ?? {};
  const active = new Set(activeCertifications(badges).map((badge) => badge.name));

  return {
    $schema: 'https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json',
    basics: {
      name: ownerName(settings),
      label: text(identity.job_title),
      image: text(settings.profile_photo_url),
      email: contactEmail(content),
      url: SITE_URL,
      summary: resumeSummary(settings, content) || undefined,
      location: { city: text(identity.locality), countryCode: text(identity.country) },
      profiles: profiles.map((url) => ({ network: new URL(url).hostname.replace(/^www\./, ''), url })),
    },
    work: allRoles(content).map((role) => ({
      name: text(role.company),
      position: text(role.role),
      location: text(role.location),
      ...yearRange(role.period),
      summary: text(role.description),
      highlights: list(role.tags),
    })),
    education: list(content.education?.items).map((item) => ({
      institution: text(item.institution),
      area: text(item.specialization),
      studyType: text(item.degree),
      ...yearRange(item.period),
    })),
    awards: list(content.awards?.items).map((award) => ({
      title: text(award.title),
      date: text(award.year),
      awarder: text(award.issuer),
      summary: text(award.description),
    })),
    certificates: (content.awards ? badges : [])
      .map((badge) => ({ ...parseBadge(badge.title), id: badge.badge_id }))
      .filter((badge) => active.has(badge.name))
      .map(({ name, issuer, id }) => ({
        name,
        issuer: issuer || undefined,
        url: id ? `https://www.credly.com/badges/${id}` : undefined,
      })),
    publications: [...list(content.publications?.journals), ...list(content.publications?.articles)].map(
      (item) => ({
        name: text(item.title),
        publisher: text(item.publisher),
        releaseDate: text(item.date),
        url: text(item.link),
      })
    ),
    skills: list(content.about?.skills).map((skill) => ({ name: text(skill) })),
    projects: (content.projects ? projects : []).map((project) => ({
      name: text(project.title),
      description: text(project.tagline),
      highlights: project.impact.map((item) => `${item.metric}: ${item.value}`),
      keywords: project.technologies,
      startDate: project.year?.match(/\d{4}/)?.[0],
      url: text(project.project_url) || text(project.link),
    })),
    meta: { canonical: `${SITE_URL}/resume.json`, lastModified: lastModified?.toISOString() },
  };
}
