export interface ProjectRow {
  id: number;
  title: string;
  tagline: string | null;
  challenge: string | null;
  solution: string | null;
  impact: { metric: string; value: string }[];
  technologies: string[];
  category: string | null;
  icon_name: string | null;
  year: string | null;
  link: string | null;
  project_url: string | null;
  thumbnail_url: string | null;
  snapshot_url: string | null;
  has_snapshot: boolean | null;
  updated_at?: string | Date | null;
}

/** JSON columns arrive parsed or as text, depending on how the row was written. */
function parseArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function normalizeProject(row: any): ProjectRow {
  return {
    ...row,
    impact: parseArray(row.impact)
      .map((item: any) => ({
        metric: typeof item?.metric === 'string' ? item.metric : '',
        value: typeof item?.value === 'string' ? item.value : '',
      }))
      .filter((item) => item.metric && item.value),
    technologies: parseArray(row.technologies)
      .filter((tech): tech is string => typeof tech === 'string')
      .map((tech) => tech.trim())
      .filter(Boolean),
  };
}
