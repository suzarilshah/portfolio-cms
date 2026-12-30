// The site owner. Used when ADMIN_EMAILS is unset so a missing variable locks
// the CMS down to one known account rather than opening or bricking it.
export const OWNER_EMAIL = 'suzarilshah@gmail.com';

export function parseAdminEmails(raw: string | undefined): string[] {
  const entries = (raw ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  return entries.length > 0 ? entries : [OWNER_EMAIL];
}

export function isAdminEmail(
  email: string | null | undefined,
  raw: string | undefined = process.env.ADMIN_EMAILS
): boolean {
  if (!email) return false;
  return parseAdminEmails(raw).includes(email.trim().toLowerCase());
}

/**
 * The owner's Stack Auth account. An account id cannot be typed in by somebody
 * else, so this, not the address, is what makes the owner the owner.
 * `ADMIN_USER_IDS` replaces it.
 */
export const OWNER_USER_ID = '4914ed3d-5f80-42c8-aaa8-99cb04508740';

export function parseAdminUserIds(raw: string | undefined): string[] {
  const entries = (raw ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  return raw === undefined || raw.trim() === '' ? [OWNER_USER_ID] : entries;
}

export interface AdminCandidate {
  id?: string | null;
  primaryEmail?: string | null;
  primaryEmailVerified?: boolean | null;
}

/**
 * Who may use the CMS. This is the only test: the pages and the API both call it.
 *
 * An address alone is not proof. Stack Auth accepts sign-ups, and an address is
 * unique only as a sign-in method, so a second account can show the owner's
 * address. A listed address counts only when Stack Auth verified it; a pinned
 * account id always counts.
 */
export function isAdminUser(
  user: AdminCandidate | null | undefined,
  env: Record<string, string | undefined> = process.env
): boolean {
  if (!user) return false;
  if (user.id && parseAdminUserIds(env.ADMIN_USER_IDS).includes(user.id)) return true;
  return user.primaryEmailVerified === true && isAdminEmail(user.primaryEmail, env.ADMIN_EMAILS);
}
