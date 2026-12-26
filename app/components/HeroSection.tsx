import { Download } from 'lucide-react';
import CmsImage from '@/components/CmsImage';
import Action from '@/components/public/Action';
import TextLink from '@/components/public/TextLink';
import { PERSON } from '@/lib/site';

export interface HeroCredential {
  label: string;
  issuer?: string;
  url?: string;
  since?: string;
}

export interface HeroContent {
  headline?: string;
  subheadline?: string;
  description?: string;
  typing_phrases?: string[];
  curved_text?: string;
  credentials?: HeroCredential[];
  primary_cta?: { label?: string; href?: string };
  secondary_cta?: { label?: string; href?: string };
  /** Retired fields, declared so old rows do not fail validation on save. */
  tagline?: string;
  highlight?: string[];
}

/**
 * Defaults, exported because the Hero editor in /admin seeds its form from
 * them. The editor and this component must agree on field names or the CMS
 * writes to keys nothing renders.
 *
 * `tagline` is read as a fallback for `subheadline`, for rows that still have
 * it. An uploaded resume replaces the secondary button.
 */
export const DEFAULT_HERO = {
  headline: 'Building the Future of',
  subheadline: 'Microsoft MVP • Docker Captain • Platform Engineering Leader',
  description:
    'Muhammad Suzaril Shah, Senior IT Systems Engineer at Swift specializing in Azure Cloud Architecture, Kubernetes orchestration, DevOps automation, and IoT cloud solutions. Microsoft MVP and Docker Captain driving digital transformation across Southeast Asia.',
  typing_phrases: [
    'Azure Cloud Architect',
    'DevOps Advocate',
    'Platform Engineering Leader',
    'Microsoft MVP',
    'Docker Captain',
  ],
  credentials: [] as HeroCredential[],
  primary_cta: { label: 'Schedule Consultation', href: '#contact' },
  secondary_cta: { label: 'View Expertise', href: '#experience' },
};

const DEFAULT_CREDENTIALS: HeroCredential[] = [
  { label: 'Microsoft MVP', issuer: 'AI & Azure', url: 'https://mvp.microsoft.com/en-us/PublicProfile/5005264' },
  { label: 'Docker Captain', issuer: 'Docker Inc.', url: 'https://www.docker.com/captains/' },
  { label: 'AWS Community Builder', issuer: 'Amazon Web Services' },
  { label: 'Professional Technologist', issuer: 'MBOT' },
];

/** A saved button, with the default for a part that is empty. */
function resolveCta(saved: { label?: string; href?: string } | undefined, fallback: { label: string; href: string }) {
  return { label: saved?.label?.trim() || fallback.label, href: saved?.href?.trim() || fallback.href };
}

interface HeroSettings {
  resume_url?: string | null;
  profile_photo_url?: string | null;
  identity?: { name?: string; job_title?: string; employer?: string; locality?: string } | null;
}

/**
 * The first screen answers what a recruiter asks first: who, what role, where,
 * and what proves it. All of it comes from the CMS. A job that is not saved is
 * left out, because an old one in the code would be a false claim.
 */
export default function HeroSection({ content, settings }: { content?: HeroContent; settings?: HeroSettings }) {
  const headline = content?.headline || DEFAULT_HERO.headline;
  // Old rows hold the strapline in `tagline`. The editor saves `subheadline`.
  const strapline = content?.subheadline || content?.tagline || DEFAULT_HERO.subheadline;
  const description = content?.description || DEFAULT_HERO.description;
  const primary = resolveCta(content?.primary_cta, DEFAULT_HERO.primary_cta);
  const secondary = resolveCta(content?.secondary_cta, DEFAULT_HERO.secondary_cta);
  const credentials = content?.credentials?.length ? content.credentials : DEFAULT_CREDENTIALS;
  const resumeUrl = settings?.resume_url;
  const photo = settings?.profile_photo_url;

  const identity = settings?.identity;
  const name = identity?.name || PERSON.name;
  const job = [identity?.job_title, identity?.employer].filter(Boolean).join(' at ');
  const role = [job, job && identity?.locality].filter(Boolean).join(', ');

  // One that is also a credential is already on the screen, in the row below.
  const proven = new Set(credentials.map(({ label }) => label.trim().toLowerCase()));
  const unproven = (phrases: string[]) =>
    phrases.map((phrase) => phrase.trim()).filter((phrase) => phrase && !proven.has(phrase.toLowerCase()));
  const focus = unproven(content?.typing_phrases || DEFAULT_HERO.typing_phrases);
  const caption = unproven(strapline.split('•')).join(', ');

  return (
    // The top padding must stay taller than the fixed menu.
    <section id="home" className="river pb-16 pt-28 sm:pb-20 sm:pt-36">
      <div className={photo ? 'grid items-end gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)] lg:gap-20' : ''}>
        <div className="hero-rise">
          <h1 className="text-ink">
            <span className="block text-lead font-semibold">{name} </span>
            <span className="mt-4 block max-w-[17ch] text-balance text-display font-bold [overflow-wrap:anywhere]">
              {headline}
            </span>
          </h1>

          {role && <p className="mt-6 text-pretty text-lead font-semibold text-ink">{role}</p>}
          <p className={`${role ? 'mt-2' : 'mt-6'} max-w-[56ch] text-pretty text-lead`}>{description}</p>
          {!photo && caption && <p className="mt-3 text-note text-muted">{caption}</p>}

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Action href={primary.href} look="primary">
              {primary.label}
            </Action>
            {/* An uploaded resume replaces the second button. */}
            {resumeUrl ? (
              <Action href={resumeUrl} icon={<Download size={18} aria-hidden />}>
                Download Resume
              </Action>
            ) : (
              <Action href={secondary.href}>{secondary.label}</Action>
            )}
          </div>
        </div>

        {photo && (
          <figure className="max-w-sm lg:max-w-none">
            <div className="relative aspect-[3/4] overflow-hidden rounded-media bg-surface">
              <CmsImage
                src={photo}
                alt={`Portrait of ${name}`}
                sizes="(min-width: 1024px) 336px, min(384px, calc(100vw - 40px))"
                className="object-cover"
                priority
              />
            </div>
            {caption && <figcaption className="mt-3 text-pretty text-note text-muted">{caption}</figcaption>}
          </figure>
        )}
      </div>

      <ul className="mt-14 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-rule pt-6 lg:grid-cols-4" aria-label="Credentials">
        {credentials.map(({ label, issuer, since, url }) => {
          const detail = [issuer, since].filter(Boolean).join(' · ');
          return (
            <li key={label}>
              <p className="text-pretty font-semibold text-ink">{url ? <TextLink href={url}>{label}</TextLink> : label}</p>
              {detail && <p className="mt-0.5 text-note text-muted">{detail}</p>}
            </li>
          );
        })}
      </ul>

      {focus.length > 0 && (
        <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-1 text-note text-muted" aria-label="Focus">
          {focus.map((phrase) => (
            <li key={phrase}>{phrase}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
