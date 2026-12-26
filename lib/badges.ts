/**
 * Credly's og:title arrives as one sentence:
 * "AWS Certified AI Practitioner was issued by Amazon Web Services … to NAME."
 * The badges table stores that sentence, so the parts are read back out here.
 */
export function parseBadge(title: unknown): { name: string; issuer: string } {
  if (typeof title !== 'string') return { name: '', issuer: '' };
  const [name, rest = ''] = title.split(/ was issued by /);
  const issuer = rest.replace(/ to .*$/, '').trim();
  return { name: name.trim(), issuer };
}

/** Yearly awards carry their term in the name: "Certified Trainer 2023-2024". */
function termHasEnded(name: string, year: number): boolean {
  const term = name.match(/\b(20\d{2})\s*[-–]\s*(20\d{2})\b/);
  return term !== null && Number(term[2]) < year;
}

/** False for a badge that Credly calls expired, and for a term that is over. */
export function isActiveBadge(badge: { title?: unknown } | null | undefined, year = new Date().getFullYear()): boolean {
  const { name } = parseBadge(badge?.title);
  return name !== '' && !/\(expired\)/i.test(name) && !termHasEnded(name, year);
}

/** Certifications still in force, in the owner's order. */
export function activeCertifications(
  badges: { title?: unknown }[] | null | undefined,
  year = new Date().getFullYear()
): { name: string; issuer: string }[] {
  return (Array.isArray(badges) ? badges : [])
    .filter((badge) => isActiveBadge(badge, year))
    .map((badge) => parseBadge(badge.title));
}
