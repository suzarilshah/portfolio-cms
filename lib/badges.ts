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

/** Certifications still in force, in the owner's order. */
export function activeCertifications(
  badges: { title?: unknown }[] | null | undefined
): { name: string; issuer: string }[] {
  return (Array.isArray(badges) ? badges : [])
    .map((badge) => parseBadge(badge?.title))
    .filter(({ name }) => name && !/\(expired\)/i.test(name));
}
