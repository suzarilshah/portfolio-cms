const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** The first year in a date that a person typed, such as "November 2025". Zero without one. */
export const yearOf = (text: unknown): number => Number(String(text ?? '').match(/\b(?:19|20)\d{2}\b/)?.[0] ?? 0);

/** One style for a range. The CMS holds "2022-2024", "2024 - 2025" and "2025 – Present". */
export const displayPeriod = (text: string): string =>
  text.trim().replace(/(\d{4})\s*[-–—]\s*(\d{4}|present|current)/i, (_, from, to) =>
    /^\d/.test(to) ? `${from}–${to}` : `${from} – ${to}`
  );

/**
 * True when the date is over. A bare year is over when the year is: an event
 * that is only "2026" may still come in December.
 */
export function isOver(text: unknown, now = new Date()): boolean {
  const year = yearOf(text);
  if (!year) return false;
  if (year !== now.getFullYear()) return year < now.getFullYear();
  const month = MONTHS.findIndex((name) => new RegExp(`\\b${name}`, 'i').test(String(text)));
  return month >= 0 && month < now.getMonth();
}

/** Newest first. Rows of the same year keep the owner's order. */
export const newestFirst = <T extends { date?: string; year?: string }>(items: T[]): T[] =>
  [...items].sort((a, b) => yearOf(b.date ?? b.year) - yearOf(a.date ?? a.year));

/**
 * The year of the copyright line, in UTC. Call it in a server component and
 * give the result to the client component that shows it. A client component
 * that reads the clock is drawn with the time of the server first and with the
 * time of the visitor second, and the two differ for some hours at each new year.
 */
export const copyrightYear = (now = new Date()): number => now.getUTCFullYear();
