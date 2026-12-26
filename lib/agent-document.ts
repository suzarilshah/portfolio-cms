import { projectsToMarkdown, sectionTitle, sectionToMarkdown, stripHtml, type AgentProject } from '@/lib/agent-content';
import { activeCertifications } from '@/lib/badges';
import { BLOG_URL } from '@/lib/blog';
import { allRoles, buildFaq, contactEmail, faqToMarkdown, isCurrent, ownerName } from '@/lib/faq';
import { mergeProfiles, PERSON, SITE_URL } from '@/lib/site';
import { getBadges, getLastModified, getProjects, getSettings, getVisibleContent } from '@/lib/site-data';

const DEFAULT_DESCRIPTION =
  'Senior IT Systems & Customer Engineer at Swift, Microsoft AI MVP and Docker Captain, specialising in Azure cloud architecture, Kubernetes, DevOps and AI.';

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
    `> ${stripHtml(String(settings.seo_description || DEFAULT_DESCRIPTION))}`,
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
    `- [CV as JSON](${SITE_URL}/resume.json): JSON Resume format`,
    `- [Website](${SITE_URL}): the page for people`,
  ];

  const linked = content.projects ? projects.filter((p) => p.project_url || p.link) : [];
  if (linked.length) {
    out.push('', '## Projects', '');
    out.push(...linked.map((p) => `- [${p.title}](${p.project_url || p.link}): ${stripHtml(p.tagline ?? '')}`));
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
    ...mergeProfiles(settings.identity?.same_as).map(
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

// No Cache-Control here. The routes are ISR, so Next sets it, and a CMS save
// can then clear the cached copy.
export function markdownResponse(body: string): Response {
  return new Response(body, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8', 'X-Robots-Tag': 'noindex' },
  });
}
