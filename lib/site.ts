/**
 * Single source for the canonical origin and the identity facts that search
 * engines and agents see. Everything that emits a URL (metadata, sitemap,
 * robots, JSON-LD, llms.txt) imports from here so they can never disagree
 * about www vs apex or trailing slashes.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.suzarilshah.uk').replace(/\/+$/, '');

export const PERSON = {
  name: 'Muhammad Suzaril Shah',
  // Every spelling people actually search for. Feeds `alternateName` so Google
  // and Bing reconcile them to one entity.
  alternateNames: [
    'Suzaril Shah',
    'Muhammad Suzarilshah',
    'Muhammad Suzarilshah bin Zakaria',
    'Ts. Muhammad Suzarilshah bin Zakaria',
    'Suzarilshah',
  ],
  email: 'shah@suzarilshah.uk',
  twitter: '@suzarilshah',
  sameAs: [
    'https://www.linkedin.com/in/suzarilshah',
    'https://github.com/suzarilshah',
    'https://twitter.com/suzarilshah',
    'https://blog.suzarilshah.uk',
    'https://mvp.microsoft.com/en-us/PublicProfile/5005264',
    'https://sessionize.com/suzarilshah',
  ],
} as const;

/** Stable JSON-LD node ids, so separate schema nodes link into one graph. */
export const LD_IDS = {
  person: `${SITE_URL}/#person`,
  website: `${SITE_URL}/#website`,
  profilePage: `${SITE_URL}/#profilepage`,
  resumePage: `${SITE_URL}/resume#webpage`,
} as const;

/**
 * CMS profiles first, then the ones in code the CMS does not list.
 * `linkedin.com/in/x` and `www.linkedin.com/in/x/` are the same profile.
 */
export function mergeProfiles(cms: unknown): string[] {
  const seen = new Set<string>();
  return [...(Array.isArray(cms) ? cms : []), ...PERSON.sameAs].filter((url): url is string => {
    if (typeof url !== 'string' || !/^https?:\/\//.test(url) || !URL.canParse(url)) return false;
    const key = url
      .toLowerCase()
      .replace(/^https?:\/\/(www\.)?/, '')
      .replace(/^twitter\.com/, 'x.com')
      .replace(/\/+$/, '');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * True when a text holds the owner's name in one of its spellings. The hero
 * adds the name for a screen reader only when the headline does not show it.
 */
export function namesOwner(text: string): boolean {
  const lower = text.toLowerCase();
  return [PERSON.name, ...PERSON.alternateNames].some((name) => lower.includes(name.toLowerCase()));
}
