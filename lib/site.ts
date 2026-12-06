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
    'https://www.docker.com/captains/muhammad-suzaril-shah/',
    'https://sessionize.com/suzaril-shah',
  ],
} as const;

/** Stable JSON-LD node ids, so separate schema nodes link into one graph. */
export const LD_IDS = {
  person: `${SITE_URL}/#person`,
  website: `${SITE_URL}/#website`,
  profilePage: `${SITE_URL}/#profilepage`,
} as const;
