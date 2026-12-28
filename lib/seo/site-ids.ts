/**
 * Public IDs that the owner saves in Settings: analytics, search-engine
 * ownership codes and the IndexNow key.
 *
 * Each one goes into the page source or into a script address, so each is
 * checked against the shape that its service documents. None of them is a
 * secret: a visitor can read all five in the page or in /indexnow.txt.
 */
export const SITE_ID_SHAPES = {
  ga_measurement_id: /^G-[A-Z0-9]{4,20}$/i,
  clarity_project_id: /^[a-z0-9]{6,20}$/i,
  google_verification: /^[A-Za-z0-9_-]{20,100}$/,
  bing_verification: /^[A-Fa-f0-9]{32}$/,
  indexnow_key: /^[a-zA-Z0-9-]{8,128}$/,
} as const;

export type SiteIdField = keyof typeof SITE_ID_SHAPES;

export const SITE_ID_FIELDS = Object.keys(SITE_ID_SHAPES) as SiteIdField[];

export const SITE_ID_LABELS: Record<SiteIdField, string> = {
  ga_measurement_id: 'Google Analytics measurement ID',
  clarity_project_id: 'Microsoft Clarity project ID',
  google_verification: 'Google verification code',
  bing_verification: 'Bing verification code',
  indexnow_key: 'IndexNow key',
};

/** The trimmed value, `''` for an empty field, `null` for a wrong shape. */
export function siteId(field: SiteIdField, value: unknown): string | null {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) return '';
  return SITE_ID_SHAPES[field].test(text) ? text : null;
}

/** For a reader of saved values: a wrong shape counts as not set. */
export const validSiteId = (field: SiteIdField, value: unknown): string => siteId(field, value) || '';
