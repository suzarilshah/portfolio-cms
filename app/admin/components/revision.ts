/** What an editor shows when the server refused a save over a newer version. */
export const CONFLICT_MESSAGE = 'Not published. Another tab or window published a newer version.';

/**
 * Reads the answer to a save. A conflict gives the mark of the version that is
 * saved now: "Publish my version" sends that mark, so a third save in the
 * time between is found too.
 */
export function readConflict(status: number, body: unknown): { revision: string | undefined } | null {
  if (status !== 409 || !body || typeof body !== 'object') return null;
  const { code, revision } = body as { code?: unknown; revision?: unknown };
  if (code !== 'conflict') return null;
  return { revision: typeof revision === 'string' ? revision : undefined };
}

/**
 * The words for a save that the server refused. Each detail is one field over
 * a limit, or one wrong value. A period keeps them apart, because the name of
 * a field can hold a comma ("Work experience 2, description").
 */
export function saveError(status: number, body: unknown): string {
  const { error, details } = (body && typeof body === 'object' ? body : {}) as { error?: unknown; details?: unknown };
  const list = Array.isArray(details) ? details.filter((item): item is string => typeof item === 'string') : [];
  if (list.length > 0) return `Not published. ${list.join('. ')}.`;
  return typeof error === 'string' && error ? error : `Save failed (${status})`;
}
