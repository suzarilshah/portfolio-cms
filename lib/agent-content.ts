/**
 * Plain-markdown rendering of the CMS content, for AI agents and LLM crawlers
 * (served at /llms.txt and /llms-full.txt).
 *
 * The public page is a client-rendered, animated React tree; agents do far
 * better with a flat text document. Section content is free-form JSON owned by
 * each editor, so this walks it generically rather than hardcoding ten shapes:
 * a new field in the CMS shows up here without a code change.
 */

const SECTION_TITLES: Record<string, string> = {
  hero: 'Summary',
  about: 'About',
  skills: 'Skills',
  projects: 'Projects',
  experience: 'Experience',
  education: 'Education',
  awards: 'Awards & Recognition',
  publications: 'Publications',
  community: 'Community & Speaking',
  contact: 'Contact',
};

// Presentation-only keys that carry no meaning for a reader: styling, the
// line above a heading, how many items a list shows. `resume_targets` are the
// versions of one summary for the PDF: the same facts, said several times.
const SKIP_KEY = /^(id|eyebrow|curved_text.*|max_?posts|icon|icon_name|color|accent|theme|layout|variant|sort_order|order|is_visible|visible|show_.*|typing_phrases|.*_color|.*_opacity|resume_targets|has_snapshot|snapshot_url|thumbnail_url|image|image_url|logo|logo_url|photo|photo_url|avatar|.*_image|created_at|updated_at|badge_id)$/i;

// Keys that name an item, in order of preference.
const TITLE_KEYS = ['title', 'name', 'role', 'position', 'degree', 'headline', 'label', 'metric'];
const ORG_KEYS = ['company', 'organization', 'organisation', 'institution', 'school', 'issuer', 'event', 'publisher', 'tagline', 'value'];
const DATE_KEYS = ['period', 'duration', 'date', 'dates', 'year', 'years'];
const URL_KEY = /^(url|link|href|project_url|website|credential_url|.*_link)$/i;

export function stripHtml(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|div|h\d)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function humanize(key: string): string {
  const spaced = key.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function isScalar(v: unknown): v is string | number | boolean {
  return typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean';
}

function scalarText(v: unknown): string {
  if (typeof v === 'string') return stripHtml(v);
  if (typeof v === 'number') return String(v);
  return '';
}

function isSafeUrl(v: unknown): v is string {
  return typeof v === 'string' && /^https?:\/\//i.test(v) && !/\s/.test(v);
}

function pick(obj: Record<string, unknown>, keys: string[]): [string, string] | null {
  for (const k of keys) {
    const t = scalarText(obj[k]);
    if (t) return [k, t];
  }
  return null;
}

function dateText(obj: Record<string, unknown>): { text: string; used: string[] } {
  const direct = pick(obj, DATE_KEYS);
  if (direct) return { text: direct[1], used: [direct[0]] };
  const start = scalarText(obj.start_date ?? obj.startDate ?? obj.start);
  const end = scalarText(obj.end_date ?? obj.endDate ?? obj.end);
  if (start || end) {
    return {
      text: `${start || '?'} – ${end || (obj.current ? 'Present' : '')}`.trim(),
      used: ['start_date', 'startDate', 'start', 'end_date', 'endDate', 'end', 'current'],
    };
  }
  return { text: '', used: [] };
}

/** One object in a list → a heading line plus indented detail bullets. */
function renderItem(obj: Record<string, unknown>, depth: number): string[] {
  const indent = '  '.repeat(depth);
  const used = new Set<string>();
  const title = pick(obj, TITLE_KEYS);
  const org = pick(obj, ORG_KEYS.filter((k) => k !== title?.[0]));
  const date = dateText(obj);
  const urlKey = Object.keys(obj).find((k) => URL_KEY.test(k) && isSafeUrl(obj[k]));

  if (title) used.add(title[0]);
  if (org) used.add(org[0]);
  date.used.forEach((k) => used.add(k));
  if (urlKey) used.add(urlKey);

  let head = title ? `**${title[1]}**` : '';
  if (org) head += head ? ` — ${org[1]}` : org[1];
  if (date.text) head += head ? ` (${date.text})` : date.text;
  if (urlKey) head += head ? ` — <${obj[urlKey]}>` : `<${obj[urlKey]}>`;

  const lines: string[] = [];
  const rest = renderFields(obj, depth + 1, used);
  if (head) {
    lines.push(`${indent}- ${head}`);
    lines.push(...rest);
  } else if (rest.length) {
    // No obvious title: promote the first detail line to the bullet.
    lines.push(`${indent}- ${rest[0].trim().replace(/^- /, '')}`, ...rest.slice(1));
  }
  return lines;
}

function renderFields(obj: Record<string, unknown>, depth: number, used = new Set<string>()): string[] {
  const indent = '  '.repeat(depth);
  const lines: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    if (used.has(key) || SKIP_KEY.test(key) || value == null || value === '') continue;
    if (isScalar(value)) {
      const text = scalarText(value);
      if (!text) continue;
      const label = humanize(key);
      if (URL_KEY.test(key)) {
        if (isSafeUrl(value)) lines.push(`${indent}- ${label}: <${value}>`);
      } else if (text.includes('\n')) {
        lines.push(`${indent}- ${label}:`, ...text.split('\n').filter(Boolean).map((l) => `${indent}  ${l}`));
      } else {
        lines.push(`${indent}- ${label}: ${text}`);
      }
    } else if (Array.isArray(value)) {
      const body = renderArray(value, depth + 1);
      if (body.length) lines.push(`${indent}- ${humanize(key)}:`, ...body);
    } else if (typeof value === 'object') {
      const body = renderFields(value as Record<string, unknown>, depth + 1);
      if (body.length) lines.push(`${indent}- ${humanize(key)}:`, ...body);
    }
  }
  return lines;
}

function renderArray(arr: unknown[], depth: number): string[] {
  const indent = '  '.repeat(depth);
  const scalars = arr.filter(isScalar).map(scalarText).filter(Boolean);
  // Short tag-like lists read better inline.
  if (scalars.length === arr.length && scalars.length && scalars.every((s) => s.length < 40)) {
    return [`${indent}- ${scalars.join(', ')}`];
  }
  const lines: string[] = [];
  for (const item of arr) {
    if (isScalar(item)) {
      const t = scalarText(item);
      if (t) lines.push(`${indent}- ${t}`);
    } else if (Array.isArray(item)) {
      lines.push(...renderArray(item, depth));
    } else if (item && typeof item === 'object') {
      lines.push(...renderItem(item as Record<string, unknown>, depth));
    }
  }
  return lines;
}

/**
 * Render one section's content. Top-level long strings become paragraphs and
 * top-level arrays become their own sub-headings, which is how a reader
 * expects a résumé-shaped document to look.
 */
export function sectionToMarkdown(content: unknown): string {
  if (content == null) return '';
  if (isScalar(content)) return scalarText(content);
  if (Array.isArray(content)) return renderArray(content, 0).join('\n');

  const out: string[] = [];
  const obj = content as Record<string, unknown>;
  for (const [key, value] of Object.entries(obj)) {
    if (SKIP_KEY.test(key) || value == null || value === '') continue;
    // A button inside the page is decoration. One to another site is a link.
    if (/_cta$/i.test(key)) {
      const { label, href } = value as { label?: unknown; href?: unknown };
      if (isSafeUrl(href)) out.push(`${scalarText(label) || 'Link'}: <${href}>`);
      continue;
    }
    // The hero falls back to `tagline` only for a row with no subheadline at
    // all. An emptied subheadline shows nothing on the page, so nothing here.
    if (key === 'tagline' && obj.subheadline != null) continue;
    if (typeof value === 'string') {
      const text = stripHtml(value);
      if (!text) continue;
      if (URL_KEY.test(key)) {
        if (isSafeUrl(value)) out.push(`${humanize(key)}: <${value}>`);
      } else if (key === 'title' || key === 'subtitle' || key === 'headline' || key === 'subheadline') {
        out.push(`*${text}*`);
      } else {
        out.push(text);
      }
    } else if (typeof value === 'number') {
      out.push(`${humanize(key)}: ${value}`);
    } else if (Array.isArray(value)) {
      const body = renderArray(value, 0);
      if (body.length) out.push(`### ${humanize(key)}\n\n${body.join('\n')}`);
    } else if (typeof value === 'object') {
      const body = renderFields(value as Record<string, unknown>, 0);
      if (body.length) out.push(`### ${humanize(key)}\n\n${body.join('\n')}`);
    }
  }
  return out.join('\n\n');
}

export interface AgentProject {
  title?: string;
  tagline?: string;
  category?: string;
  year?: string;
  challenge?: string;
  solution?: string;
  impact?: { metric: string; value: string }[];
  technologies?: string[];
  project_url?: string | null;
  link?: string | null;
}

export function projectsToMarkdown(projects: AgentProject[]): string {
  return projects
    .filter((p) => p?.title)
    .map((p) => {
      const lines = [`### ${stripHtml(p.title!)}`];
      const meta = [p.tagline, p.category, p.year].filter(Boolean).map((s) => stripHtml(String(s)));
      if (meta.length) lines.push(`*${meta.join(' · ')}*`);
      if (p.challenge) lines.push(`- Challenge: ${stripHtml(p.challenge)}`);
      if (p.solution) lines.push(`- Solution: ${stripHtml(p.solution)}`);
      if (p.impact?.length) lines.push(`- Impact: ${p.impact.map((i) => `${i.metric} ${i.value}`).join('; ')}`);
      if (p.technologies?.length) lines.push(`- Technologies: ${p.technologies.join(', ')}`);
      const url = [p.project_url, p.link].find(isSafeUrl);
      if (url) lines.push(`- Link: <${url}>`);
      return lines.join('\n');
    })
    .join('\n\n');
}

export function sectionTitle(key: string): string {
  return SECTION_TITLES[key] ?? humanize(key);
}
