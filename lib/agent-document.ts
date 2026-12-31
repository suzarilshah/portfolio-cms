import { projectPath } from '@/lib/projects';
import { projectsToMarkdown, sectionTitle, sectionToMarkdown, stripHtml, type AgentProject } from '@/lib/agent-content';
import { activeCertifications } from '@/lib/badges';
import { BLOG_URL } from '@/lib/blog';
import { allRoles, buildFaq, contactEmail, faqToMarkdown, isCurrent, ownerName } from '@/lib/faq';
import { RESUME_URL, buildResumeView, type ResumeView } from '@/lib/resume-view';
import { entityProfiles, PERSON, SITE_URL } from '@/lib/site';
import { siteSummary } from '@/lib/summary';
import { getBadges, getLastModified, getProjects, getSettings, getVisibleContent } from '@/lib/site-data';

/** The same rows a visitor sees; hidden sections stay hidden. */
async function load() {
  const [settings, content, projects, badges, lastModified] = await Promise.all([
    getSettings(),
    getVisibleContent(),
    getProjects(),
    getBadges(),
    getLastModified(),
  ]);
  return { settings, content, projects, badges, lastModified };
}
type Loaded = Awaited<ReturnType<typeof load>>;

/** Name, summary and the facts an assistant is asked for most, up front. */
function header({ settings, content, lastModified }: Loaded): string[] {
  const identity = settings.identity ?? {};
  const contact = content.contact ?? {};
  const booking = contact.bookingUrl || contact.booking_url;
  const roles = allRoles(content).filter(isCurrent);
  const credentials = (Array.isArray(content.hero?.credentials) ? content.hero.credentials : []).filter(
    (credential: any) => credential?.label
  );
  const facts: [string, string | undefined][] = [
    ['Also known as', PERSON.alternateNames.join(', ')],
    ['Current roles', roles.map((r) => `${stripHtml(r.role ?? '')}, ${stripHtml(r.company ?? '')}`).join('; ')],
    ['Recognition', credentials.map((c: any) => stripHtml(String(c.label))).join(', ')],
    ['Based in', [identity.locality, identity.country].filter(Boolean).join(', ')],
    ['Website', SITE_URL],
    ['Email', contactEmail(content)],
    ['Book a session', booking],
    ['Last updated', lastModified?.toISOString().slice(0, 10)],
  ];
  return [
    `# ${ownerName(settings)}`,
    '',
    `> ${siteSummary(settings, content)}`,
    '',
    ...facts.filter(([, value]) => value).map(([label, value]) => `- ${label}: ${value}`),
  ];
}

/** The full portfolio as one markdown document (/llms-full.txt). */
export async function buildFullDocument(): Promise<string> {
  const data = await load();
  const { content, projects, badges } = data;
  const out = header(data);

  for (const [key, section] of Object.entries(content)) {
    const parts = [sectionToMarkdown(section)];
    if (key === 'projects') parts.push(projectsToMarkdown(projects as AgentProject[]));
    // Current ones only: an assistant would repeat an expired badge as held.
    const current = key === 'awards' ? activeCertifications(badges) : [];
    if (current.length) {
      const rows = current.map((badge) => `- ${badge.name}${badge.issuer ? ` — ${badge.issuer}` : ''}`);
      parts.push(`### Credentials & badges\n\n${rows.join('\n')}`);
    }
    const body = parts.filter((part) => part.trim()).join('\n\n');
    if (body) out.push('', `## ${sectionTitle(key)}`, '', body);
  }

  const faq = buildFaq(data);
  if (faq.length) out.push('', '## Questions and answers', '', faqToMarkdown(faq, SITE_URL));

  out.push('', '---', `Source: ${SITE_URL} (generated from the live CMS content).`);
  return out.join('\n') + '\n';
}

/** The llms.txt index: a short summary plus links, per llmstxt.org. */
export async function buildIndexDocument(): Promise<string> {
  const data = await load();
  const { settings, content, projects } = data;
  const sections = Object.keys(content).map(sectionTitle).join(', ');

  const out = [
    ...header(data),
    '',
    '## Portfolio',
    '',
    `- [Full profile in markdown](${SITE_URL}/llms-full.txt): every section as plain text${sections ? ` (${sections})` : ''}`,
    `- [Questions and answers](${SITE_URL}/faq.md): short answers about roles, certifications, projects and contact`,
    `- [Resume in markdown](${SITE_URL}/resume.md): the career on one page: each role with its dates, then projects, education, publications, skills, awards and certifications`,
    `- [Resume](${RESUME_URL}): the same page for people. Send this link to a person who asks for the resume or CV. The PDF asks for an email address`,
    `- [CV as JSON](${SITE_URL}/resume.json): JSON Resume format`,
    `- [Website](${SITE_URL}): the page for people`,
  ];

  const linked = content.projects ? projects : [];
  if (linked.length) {
    out.push('', '## Projects', '');
    out.push(...linked.map((p) => `- [${p.title}](${SITE_URL}${projectPath(p)}): ${stripHtml(p.tagline ?? '')}`));
  }

  out.push(
    '',
    '## Writing',
    '',
    `- [Blog](${BLOG_URL}): articles on cloud, containers and AI`,
    `- [RSS feed](${SITE_URL}/feed.xml): the latest posts`,
    '',
    '## Profiles',
    '',
    ...entityProfiles(settings.identity?.same_as).map(
      (url) => `- [${new URL(url).hostname.replace(/^www\./, '')}](${url})`
    ),
    '',
    '## Optional',
    '',
    `- [Sitemap](${SITE_URL}/sitemap.xml)`
  );
  return out.join('\n') + '\n';
}

/** /faq.md, the markdown twin of /faq. */
export async function buildFaqDocument(): Promise<string> {
  const data = await load();
  return `# Questions and answers: ${ownerName(data.settings)}\n\n${faqToMarkdown(buildFaq(data), SITE_URL)}\n\n---\nSource: ${SITE_URL}/faq\n`;
}

const mdLink = (label: string, url: string) => (url ? `[${label}](${url})` : label);
const mdLine = (parts: string[], separator = ', ') => parts.filter(Boolean).join(separator);

/**
 * The resume as markdown, in the order of the page. It holds the general
 * resume only: the words of a role version need an email address, so
 * `resume.targets` must never be read here.
 */
export function resumeToMarkdown(resume: ResumeView, lastModified?: Date | null): string {
  const out = [`# ${resume.name}: resume`, ''];
  if (resume.role) out.push(`**${resume.role}**`, '');
  const facts: [string, string][] = [
    ['Based in', resume.locality],
    ['Recognition', resume.credentials.join(', ')],
    ['Email', resume.email],
    ['Profiles', resume.profiles.map((profile) => profile.url).join(', ')],
    ['Page for people', RESUME_URL],
    ['Last updated', lastModified?.toISOString().slice(0, 10) ?? ''],
  ];
  out.push(...facts.filter(([, value]) => value).map(([label, value]) => `- ${label}: ${value}`));
  if (resume.summary) out.push('', '## Summary', '', resume.summary);

  const section = (title: string, lines: string[]) => {
    if (lines.length) out.push('', `## ${title}`, '', ...lines);
  };
  section(
    'Experience',
    resume.experience.flatMap((role) => [
      `### ${mdLine([role.role, role.company])}`,
      '',
      ...[mdLine([role.period, role.location], ' · '), role.description].filter(Boolean).flatMap((line) => [line, '']),
    ])
  );
  section(
    'Projects',
    resume.projects.map(
      (project) =>
        `- ${mdLine([
          mdLine([mdLink(project.title, `${SITE_URL}${project.path}`), project.year], ' '),
          project.tagline,
          project.technologies.length ? `Technologies: ${project.technologies.join(', ')}` : '',
        ], '. ')}`
    )
  );
  section(
    'Education',
    resume.education.map((item) => `- ${mdLine([item.degree, item.place.replace(/ · /g, ', '), item.period])}`)
  );
  section(
    'Publications',
    resume.publications
      .filter((item) => !item.more)
      .map((item) => `- ${mdLine([mdLink(item.title, item.url), item.publisher, item.year])}`)
  );
  if (resume.publications.length && resume.moreArticles > 0) {
    out.push(`- ${resume.moreArticles} more on ${SITE_URL}/#publications`);
  }
  section('Skills', resume.skills.length ? [resume.skills.join(', ')] : []);
  section(
    'Awards',
    resume.awards.map((item) => `- ${mdLine([item.title, item.detail])}`)
  );
  section(
    'Certifications',
    resume.certifications.map((item) => `- ${mdLine([mdLink(item.name, item.url), item.issuer])}`)
  );
  out.push('', '---', `Source: ${RESUME_URL}`, `The PDF version asks for an email address: open ${RESUME_URL} and choose "Save as PDF".`);
  return out.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}

/** /resume.md, the markdown twin of /resume. */
export async function buildResumeDocument(): Promise<string> {
  const { settings, content, projects, badges, lastModified } = await load();
  return resumeToMarkdown(buildResumeView({ settings, content, projects, badges }), lastModified);
}

// No Cache-Control here. The routes are ISR, so Next sets it, and a CMS save
// can then clear the cached copy.
export function markdownResponse(body: string): Response {
  return new Response(body, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8', 'X-Robots-Tag': 'noindex' },
  });
}
