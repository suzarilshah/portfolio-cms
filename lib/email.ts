import { Resolver } from 'node:dns/promises';

const EMAIL_MAX = 254;
const ADDRESS = /^[^\s@<>()[\]\\,;:"]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/;

/** The address in the form it is stored in, or null when it is not an address. */
export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= EMAIL_MAX && ADDRESS.test(email) ? email : null;
}

type MailResolver = Pick<Resolver, 'resolveMx' | 'resolve4' | 'resolve6'>;

/** DNS says that the name, or the record, is not there. A timeout is not this. */
const isAbsent = (error: unknown) => ['ENOTFOUND', 'ENODATA'].includes((error as { code?: string })?.code ?? '');

/**
 * Whether the domain of an address can receive mail: it stops "a@b.cc" and
 * typing errors, not a real domain with an invented name in front.
 *
 * Only a clear "no" from DNS refuses an address. If DNS is slow or fails, the
 * visitor must not pay for it.
 */
export async function domainTakesMail(
  domain: string,
  resolver: MailResolver = new Resolver({ timeout: 1500, tries: 1 })
): Promise<boolean> {
  try {
    const records = await resolver.resolveMx(domain);
    // One record with an empty name is how a domain says "no mail" (RFC 7505).
    return records.some((record) => record.exchange !== '' && record.exchange !== '.');
  } catch (error) {
    if (!isAbsent(error)) return true;
  }
  // With no MX record, mail goes to the address of the domain itself (RFC 5321).
  const found = await Promise.all(
    [resolver.resolve4(domain), resolver.resolve6(domain)].map((lookup) =>
      lookup.then((records) => records.length > 0, (error) => !isAbsent(error))
    )
  );
  return found.some(Boolean);
}
