import type { ResumePick } from '@/lib/content/about';
import type { ResumeTarget, ResumeView } from '@/lib/resume-view';

/** Certifications on their own line in the general PDF. The others follow in one paragraph. */
export const ATS_CERTIFICATION_LINES = 8;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The items that a version names, in the order of the version. `wanted` holds
 * parts of names. An item the owner does not hold cannot come out of here.
 */
function pick<T>(items: T[], wanted: string[], name: (item: T) => string): T[] {
  const left = new Set(items);
  return wanted.flatMap((part) => {
    const found = [...left].filter((item) => name(item).toLowerCase().includes(part.toLowerCase()));
    found.forEach((item) => left.delete(item));
    return found;
  });
}

export type TailoredResume = ReturnType<typeof tailorResume>;

/**
 * One finished PDF: the general resume, or the version for one target role.
 *
 * A version shows only what it names, because a recruiter reads for one role.
 * The facts come from the view: the title, the company and the dates of a job
 * are never in a version, and a name that the view does not hold gives nothing.
 */
export function tailorResume(resume: ResumeView, target?: ResumeTarget | null) {
  const chosen = <T,>(key: ResumePick, items: T[], name: (item: T) => string, general: T[] = items) => {
    const wanted = target?.[key];
    return wanted ? pick(items, wanted, name) : general;
  };

  const jobs = target?.experience ?? [];
  const taken = new Set<number>();
  const worded = resume.experience.flatMap((job) => {
    const at = jobs.findIndex((item, index) => !taken.has(index) && same(item.company, job.company));
    // A second job at one company keeps its own text, so a promotion is not lost.
    if (at === -1) return jobs.some((item) => same(item.company, job.company)) ? [{ ...job, bullets: [] as string[] }] : [];
    taken.add(at);
    return [{ ...job, bullets: jobs[at].bullets }];
  });
  // No job left, for example after a company got a new name: show each job, not an empty resume.
  const experience = worded.length ? worded : resume.experience.map((job) => ({ ...job, bullets: [] as string[] }));

  const wantedCertifications = target?.certifications ?? [];
  const certifications = wantedCertifications.length
    ? { first: pick(resume.certifications, wantedCertifications, (item) => item.name), rest: [] }
    : {
        first: resume.certifications.slice(0, ATS_CERTIFICATION_LINES),
        rest: resume.certifications.slice(ATS_CERTIFICATION_LINES),
      };

  const skills: string[] = [];
  for (const skill of target?.skills.length ? target.skills : resume.skills) {
    if (!skills.some((item) => same(item, skill))) skills.push(skill);
  }

  return {
    label: target?.label ?? '',
    name: resume.name,
    headline: target?.headline || resume.role,
    credentials: resume.credentials,
    locality: resume.locality,
    email: resume.email,
    profiles: chosen('links', resume.profiles, (item) => item.url),
    summary: target?.summary || resume.summary,
    skills,
    experience,
    education: resume.education,
    certifications,
    projects: chosen('projects', resume.projects, (item) => item.title),
    // The general resume has no talks: the page has no list of them either.
    talks: chosen('talks', resume.talks, (item) => item.title, []),
    publications: chosen(
      'publications',
      resume.publications,
      (item) => item.title,
      resume.publications.filter((item) => !item.more)
    ),
    awards: chosen('awards', resume.awards, (item) => item.title),
  };
}

/**
 * Which target roles each item of the page is for: the data behind the role
 * filter of /resume. It holds role ids only. The words of a version stay on the
 * server, because the PDF needs an email address.
 *
 * A role with no choice for a section keeps the whole section.
 */
export function roleFilter(resume: ResumeView) {
  const versions = resume.targets.map((target) => ({ target, pdf: tailorResume(resume, target) }));
  const roles = <T,>(items: T[], shown: (version: (typeof versions)[number], item: T, index: number) => boolean) =>
    items.map((item, index) => versions.filter((version) => shown(version, item, index)).map(({ target }) => target.id));

  return {
    // The versions name more skills than the page lists. No skill in common: keep the list.
    skills: roles(resume.skills, ({ pdf }, skill) => {
      const common = resume.skills.filter((item) => pdf.skills.some((other) => same(other, item)));
      return !common.length || common.includes(skill);
    }),
    experience: roles(resume.experience, ({ pdf }, job) =>
      pdf.experience.some((item) => item.company === job.company && item.role === job.role && item.period === job.period)
    ),
    certifications: roles(resume.certifications, ({ pdf }, item) =>
      [...pdf.certifications.first, ...pdf.certifications.rest].includes(item)
    ),
    projects: roles(resume.projects, ({ pdf }, item) => pdf.projects.includes(item)),
    publications: roles(resume.publications, ({ pdf }, item) => pdf.publications.includes(item)),
    awards: roles(resume.awards, ({ pdf }, item) => pdf.awards.includes(item)),
  };
}
