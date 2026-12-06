import pool from '@/lib/db';
import { PERSON, SITE_URL } from '@/lib/site';
import { projectsToMarkdown, sectionTitle, sectionToMarkdown, stripHtml, type AgentProject } from '@/lib/agent-content';

const DEFAULT_ORDER = ['hero', 'about', 'skills', 'projects', 'experience', 'education', 'awards', 'publications', 'community', 'contact'];

interface Loaded {
  sections: Record<string, unknown>;
  order: string[];
  projects: AgentProject[];
  badges: string[];
  settings: Record<string, any>;
}

function asArray(v: unknown): unknown[] {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') {
    try {
      const parsed = JSON.parse(v);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

async function load(): Promise<Loaded> {
  const empty: Loaded = { sections: {}, order: DEFAULT_ORDER, projects: [], badges: [], settings: {} };
  if (!process.env.DATABASE_URL) return empty;
  try {
    // Same reads and visibility rules as app/page.tsx, so agents see exactly
    // what a visitor sees — hidden sections stay hidden.
    const [sectionsRes, projectsRes, badgesRes, settingsRes] = await Promise.all([
      pool.query('SELECT section_key, content, is_visible FROM content_sections ORDER BY sort_order ASC'),
      pool.query('SELECT * FROM projects WHERE is_visible = $1 ORDER BY sort_order ASC, created_at DESC', [true]),
      pool.query('SELECT title FROM badges ORDER BY sort_order ASC'),
      pool.query('SELECT * FROM site_settings LIMIT 1'),
    ]);
    const visible = sectionsRes.rows.filter((r: any) => r.is_visible !== false);
    return {
      sections: Object.fromEntries(visible.map((r: any) => [r.section_key, r.content])),
      order: visible.length ? visible.map((r: any) => r.section_key) : DEFAULT_ORDER,
      projects: projectsRes.rows.map((p: any) => ({
        ...p,
        impact: asArray(p.impact) as AgentProject['impact'],
        technologies: asArray(p.technologies).filter((t): t is string => typeof t === 'string'),
      })),
      badges: badgesRes.rows.map((b: any) => (typeof b.title === 'string' ? stripHtml(b.title) : '')).filter(Boolean),
      settings: settingsRes.rows[0] || {},
    };
  } catch (error) {
    console.error('agent-document: database read failed', error);
    return empty;
  }
}

function header(settings: Record<string, any>): string[] {
  const description =
    settings.seo_description ||
    'Senior IT Systems & Customer Engineer at Swift, Microsoft AI MVP and Docker Captain, specialising in Azure cloud architecture, Kubernetes, DevOps and AI.';
  return [
    `# ${PERSON.name}`,
    '',
    `> ${stripHtml(String(description))}`,
    '',
    `Also known as: ${PERSON.alternateNames.join(', ')}.`,
    `Website: ${SITE_URL} · Email: ${PERSON.email}`,
    `Profiles: ${PERSON.sameAs.join(' · ')}`,
  ];
}

/** The full portfolio as one markdown document (/llms-full.txt). */
export async function buildFullDocument(): Promise<string> {
  const { sections, order, projects, badges, settings } = await load();
  const out = header(settings);

  for (const key of order) {
    let body = '';
    if (key === 'projects') {
      const intro = sectionToMarkdown(sections.projects);
      body = [intro, projectsToMarkdown(projects)].filter(Boolean).join('\n\n');
    } else if (key === 'awards') {
      const intro = sectionToMarkdown(sections.awards);
      const list = badges.length ? `### Credentials & badges\n\n${badges.map((b) => `- ${b}`).join('\n')}` : '';
      body = [intro, list].filter(Boolean).join('\n\n');
    } else {
      body = sectionToMarkdown(sections[key]);
    }
    if (body.trim()) out.push('', `## ${sectionTitle(key)}`, '', body.trim());
  }

  out.push('', '---', `Source: ${SITE_URL} (generated from the live CMS content).`);
  return out.join('\n') + '\n';
}

/** The llms.txt index: a short summary plus links, per llmstxt.org. */
export async function buildIndexDocument(): Promise<string> {
  const { sections, order, settings } = await load();
  const out = header(settings);
  const about = sectionToMarkdown(sections.about).split('\n\n')[0];
  if (about) out.push('', about);

  out.push(
    '',
    '## Portfolio',
    '',
    `- [Full profile in markdown](${SITE_URL}/llms-full.txt): every section of the site — ${order.map(sectionTitle).join(', ')} — as plain text`,
    `- [Website](${SITE_URL}): the human-facing portfolio`,
    '',
    '## Profiles',
    '',
    ...PERSON.sameAs.map((url) => `- [${new URL(url).hostname.replace(/^www\./, '')}](${url})`),
    '',
    '## Optional',
    '',
    `- [Sitemap](${SITE_URL}/sitemap.xml)`
  );
  return out.join('\n') + '\n';
}

export function markdownResponse(body: string): Response {
  return new Response(body, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      // CDN-cached for an hour, refreshed in the background: CMS edits reach
      // agents quickly without every crawler hit querying the database.
      'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
      'X-Robots-Tag': 'noindex',
    },
  });
}
