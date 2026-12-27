import { cache } from 'react';
import pool from '@/lib/db';
import { normalizeProject } from '@/lib/projects';

/**
 * Every read the public site makes, in one place.
 *
 * The page, the layout, the FAQ, llms.txt, the feed and resume.json all render
 * from these loaders, so they cannot disagree about what is visible. `cache`
 * dedupes them within a render: layout and page ask for the same settings row
 * and only one query runs.
 *
 * Failure policy: public pages are cached (ISR), so a failed read must not
 * return placeholder content — that would replace a good cached page with
 * fallbacks for minutes. In production the error propagates, and Next keeps
 * serving the last good version. With no DATABASE_URL at all (CI, a fresh
 * clone) the site still renders from defaults.
 */

export interface SectionRow {
  section_key: string;
  content: any;
  is_visible: boolean | null;
  updated_at: string | Date | null;
}

async function read<T>(label: string, sql: string, params: unknown[] = []): Promise<T[]> {
  if (!process.env.DATABASE_URL) return [];
  try {
    return (await pool.query(sql, params)).rows as T[];
  } catch (error) {
    console.error(`site-data: could not read ${label}`, error);
    if (process.env.NODE_ENV === 'production') throw error;
    return [];
  }
}

const readSettings = cache(
  async (): Promise<Record<string, any>> =>
    (await read<Record<string, any>>('settings', 'SELECT * FROM site_settings WHERE id = $1', [1]))[0] ?? {}
);

/**
 * The settings row for public pages. Pages hand it to client components, which
 * puts it in the page source, so the address of the resume file is left out:
 * `/api/resume/download` gives it in return for an email address.
 */
export const getSettings = cache(async (): Promise<Record<string, any>> => {
  const { resume_url, ...settings } = await readSettings();
  return { ...settings, has_resume_file: Boolean(resume_url) };
});

/** For the download route only. Do not pass it to a page. */
export async function getResumeFileUrl(): Promise<string> {
  return (await readSettings()).resume_url || '';
}

export const getSections = cache(() =>
  read<SectionRow>(
    'sections',
    'SELECT section_key, content, is_visible, updated_at FROM content_sections ORDER BY sort_order ASC'
  )
);

export const getBadges = cache(() =>
  read<Record<string, any>>('badges', 'SELECT * FROM badges ORDER BY sort_order ASC')
);

export const getProjects = cache(async () =>
  (
    await read<any>(
      'projects',
      'SELECT * FROM projects WHERE is_visible = $1 ORDER BY sort_order ASC, created_at DESC',
      [true]
    )
  ).map(normalizeProject)
);

/** Content of the visible sections only, keyed by section. */
export async function getVisibleContent(): Promise<Record<string, any>> {
  const rows = await getSections();
  return Object.fromEntries(
    rows.filter((row) => row.is_visible !== false).map((row) => [row.section_key, row.content ?? {}])
  );
}

/** The latest content edit, for sitemap `lastmod` and JSON-LD `dateModified`. */
export async function getLastModified(): Promise<Date | undefined> {
  const [sections, projects] = await Promise.all([getSections(), getProjects()]);
  const times = [...sections, ...projects]
    .map((row) => (row.updated_at ? new Date(row.updated_at).getTime() : NaN))
    .filter((time) => Number.isFinite(time));
  return times.length ? new Date(Math.max(...times)) : undefined;
}
