/**
 * Closed sets the About section validates against and renders from.
 *
 * This is a plain module, not an export from the component, because the
 * validator runs inside API routes: importing it from AboutSection.tsx would
 * pull framer-motion and lucide into the server bundle for the sake of one
 * string array.
 *
 * The rule it enforces is the one in CLAUDE.md — a closed set is validated
 * against the same list the renderer looks up, so a value can never be saved
 * that the page cannot draw.
 */

export const ABOUT_INTEREST_ICONS = [
  'gaming',
  'tv',
  'music',
  'coffee',
  'reading',
  'travel',
  'photography',
  'fitness',
  'sparkle',
] as const;

export type AboutInterestIcon = (typeof ABOUT_INTEREST_ICONS)[number];

/** What an unknown or missing icon name falls back to. */
export const DEFAULT_INTEREST_ICON: AboutInterestIcon = 'sparkle';

/**
 * A saved icon name as one of the names above. Older content used the icon
 * component's own name, such as `Gamepad` or `Tv`.
 */
export function interestIcon(name: unknown): AboutInterestIcon {
  const key = String(name ?? '').toLowerCase();
  if (key === 'gamepad') return 'gaming';
  return ABOUT_INTEREST_ICONS.find((icon) => icon === key) ?? DEFAULT_INTEREST_ICON;
}

/** The longest summary /resume takes. Four sentences fit; a biography does not. */
export const RESUME_SUMMARY_MAX = 600;

/** Limits of a resume version: one target role for the PDF of /resume. */
export const RESUME_TARGET_LIMITS = {
  versions: 8,
  label: 60,
  headline: 120,
  skills: 24,
  skill: 50,
  certifications: 12,
  certification: 80,
  roles: 12,
  bullets: 6,
  bullet: 220,
  picks: 12,
  pick: 150,
};

/**
 * The lists of a resume version that choose what the PDF shows. Each entry is a
 * part of the name of something the site already holds. A list that was never
 * saved chooses nothing: the PDF then shows what the general one shows. An
 * empty list leaves the section out.
 */
export const RESUME_PICKS = ['projects', 'talks', 'publications', 'awards', 'links'] as const;
export type ResumePick = (typeof RESUME_PICKS)[number];

/** A resume version as the CMS holds it (`about.resume_targets`). */
export type SavedResumeTarget = {
  label?: string;
  /** The line under the name. Empty: the current job title. */
  headline?: string;
  summary?: string;
  skills?: string[];
  certifications?: string[];
  /** The jobs to show, and what each one says for this role. Never saved: each job, with its own text. */
  experience?: { company?: string; bullets?: string[] }[];
} & { [key in ResumePick]?: string[] };

/** "What you get" in the About section: a short claim and the fact behind it. */
export interface AboutBenefit {
  title?: string;
  text?: string;
}

export const ABOUT_BENEFIT_LIMITS = { items: 4, title: 80, text: 240 } as const;
