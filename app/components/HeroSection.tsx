'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Download, ExternalLink } from 'lucide-react';
import { namesOwner } from '@/lib/owner-name';
import { PERSON } from '@/lib/site';
import EmailCaptureModal from '@/components/EmailCaptureModal';
import TypingEffect from '@/components/TypingEffect';
import Marquee from '@/components/motion/Marquee';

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
  /** The credential belt. Kept from the redesign at your request. */
  credentials?: HeroCredential[];
  primary_cta?: { label?: string; href?: string };
  secondary_cta?: { label?: string; href?: string };
  /** Retired fields, declared so old rows do not fail validation on save. */
  tagline?: string;
  highlight?: string[];
}

/** The credential belt of a hero that was never saved. */
export const DEFAULT_CREDENTIALS: HeroCredential[] = [
  { label: 'Microsoft MVP', issuer: 'AI & Azure', url: 'https://mvp.microsoft.com/en-us/PublicProfile/5005264' },
  { label: 'Docker Captain', issuer: 'Docker Inc.', url: 'https://www.docker.com/captains/' },
  { label: 'AWS Community Builder', issuer: 'Amazon Web Services' },
  { label: 'Professional Technologist', issuer: 'MBOT' },
];

/**
 * The start values: what the hero shows for a field that was never saved.
 * Exported because the Hero editor in /admin seeds its form from them. The
 * editor and this component must agree, field by field: an editor that starts
 * a field empty clears it on the first save.
 *
 * A strapline, a paragraph or a list that the owner emptied stays away. The
 * headline and the two buttons always show: an empty one takes its start value.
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
  credentials: DEFAULT_CREDENTIALS,
  primary_cta: { label: 'Schedule Consultation', href: '#contact' },
  secondary_cta: { label: 'View Expertise', href: '#experience' },
};

function CredentialChip({ credential }: { credential: HeroCredential }) {
  const detail = [credential.issuer, credential.since].filter(Boolean).join(' · ');
  const body = (
    <>
      <span className="block whitespace-nowrap text-[14px] font-semibold leading-tight text-slate-900">
        {credential.label}
      </span>
      {detail && (
        <span className="mt-0.5 block whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.08em] text-slate-500">
          {detail}
        </span>
      )}
    </>
  );

  const shell =
    'mx-1.5 flex items-center gap-3 rounded-full border border-slate-200/90 bg-white/70 py-2.5 pl-5 pr-5 backdrop-blur-sm transition-colors';

  if (!credential.url) return <div className={shell}>{body}</div>;

  return (
    <a
      href={credential.url}
      target="_blank"
      rel="noreferrer"
      className={`${shell} group hover:border-primary-300 hover:bg-white`}
    >
      <span>{body}</span>
      <ExternalLink
        size={12}
        className="shrink-0 text-slate-300 transition-colors group-hover:text-primary-600"
      />
    </a>
  );
}

/** A saved button, with the default for a part that is empty. */
function resolveCta(
  saved: { label?: string; href?: string } | undefined,
  fallback: { label: string; href: string }
) {
  const label = saved?.label?.trim() || fallback.label;
  const href = saved?.href?.trim() || fallback.href;
  return { label, href, ...(href.startsWith('#') ? {} : { target: '_blank', rel: 'noopener noreferrer' }) };
}

interface Settings {
  has_resume_file?: boolean;
  [key: string]: any;
}

export default function HeroSection({ content, settings }: { content?: HeroContent; settings?: Settings }) {
  // The page needs its main heading, so an empty headline takes the start value.
  const headline = content?.headline || DEFAULT_HERO.headline;
  // `??`, not `||`: an emptied text or list stays away. Old rows hold the
  // strapline in `tagline`. The editor saves `subheadline`.
  const subheadline = content?.subheadline ?? content?.tagline ?? DEFAULT_HERO.subheadline;
  const description = content?.description ?? DEFAULT_HERO.description;
  // A blank line in the editor is not a phrase: it would pause on nothing.
  const typingPhrases = (content?.typing_phrases ?? DEFAULT_HERO.typing_phrases).filter((phrase) => phrase.trim());
  const { label: primaryLabel, ...primaryLink } = resolveCta(content?.primary_cta, DEFAULT_HERO.primary_cta);
  const { label: secondaryLabel, ...secondaryLink } = resolveCta(content?.secondary_cta, DEFAULT_HERO.secondary_cta);
  const credentials = content?.credentials ?? DEFAULT_CREDENTIALS;
  const hasResumeFile = settings?.has_resume_file;
  const [showEmailModal, setShowEmailModal] = useState(false);

  return (
    <section id="home" className="relative min-h-screen flex flex-col justify-center overflow-hidden">
      {/* The top padding must stay taller than the fixed menu, which ends 98px
          down on a phone. On a short window it is all that keeps them apart. */}
      <div className="relative z-10 max-w-[1400px] mx-auto px-4 sm:px-6 pt-28">
        <div className="flex flex-col max-w-5xl mx-auto">
          
          {/* Executive Status Line */}
          {subheadline && (
          <div
            className="hero-rise flex items-center gap-2 sm:gap-3 mb-6 sm:mb-8"
          >
            <div className="h-[1px] w-8 sm:w-12 bg-primary-500" />
            <span className="font-mono text-xs sm:text-sm font-bold tracking-widest text-primary-600 uppercase">
              {subheadline}
            </span>
          </div>
          )}

          {/* Main Headline with Typing Effect */}
          <div
            style={{ '--rise-delay': '0.1s' } as React.CSSProperties}
            className="hero-rise mb-6 sm:mb-8"
          >
            <h1 className="font-display text-3xl sm:text-4xl md:text-6xl lg:text-7xl xl:text-8xl font-bold tracking-tight text-slate-900 leading-[1.1]">
              {/* Says whose page this is, to a screen reader or a crawler that
                  reads the heading without the rest of the page. A headline
                  that shows the name needs no second one. */}
              {!namesOwner(headline) && <span className="sr-only">{PERSON.name}: </span>}
              {headline}
            </h1>
            {typingPhrases.length > 0 && (
              <div className="font-display text-2xl sm:text-3xl md:text-5xl lg:text-6xl xl:text-7xl font-bold tracking-tight text-primary-600 leading-[1.1] mt-2 min-h-[1.2em]">
                <TypingEffect
                  phrases={typingPhrases}
                  typingSpeed={80}
                  deletingSpeed={40}
                  pauseDuration={2500}
                />
              </div>
            )}
          </div>

          {/* Professional Summary */}
          <div className="grid md:grid-cols-12 gap-6 md:gap-12 items-start border-t border-slate-100 pt-6 md:pt-12">
            {/* The largest text on a phone's first screen, so it moves but never
                fades: a faded entrance would count as late paint. */}
            <div className="hero-lift md:col-span-7"
            >
              {/* The column stays without the paragraph, so the buttons keep their place. */}
              {description && (
              <p className="text-base sm:text-lg md:text-xl lg:text-2xl text-slate-600 leading-relaxed font-light">
                {description}
              </p>
              )}
            </div>

            {/* Call to Action */}
            <div
              style={{ '--rise-delay': '0.5s' } as React.CSSProperties}
              className="hero-fade md:col-span-5 flex flex-col gap-3 sm:gap-4 w-full"
            >
              <a
                {...primaryLink}
                className="group inline-flex items-center justify-between px-6 sm:px-8 py-3 sm:py-4 bg-slate-900 text-white rounded-full hover:bg-primary-600 transition-all duration-300 shadow-lg hover:shadow-primary-500/25 hover:scale-105"
              >
                <span className="font-medium text-base sm:text-lg">{primaryLabel}</span>
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-1 transition-transform" />
              </a>

              {hasResumeFile ? (
                <button
                  onClick={() => setShowEmailModal(true)}
                  className="group inline-flex items-center justify-between px-6 sm:px-8 py-3 sm:py-4 bg-white border border-slate-200 text-slate-900 rounded-full hover:border-primary-200 hover:bg-slate-50 transition-all duration-300 hover:scale-105 w-full"
                >
                  <span className="font-medium text-base sm:text-lg">Download Resume</span>
                  <Download className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-y-1 transition-transform" />
                </button>
              ) : (
                <a
                  {...secondaryLink}
                  className="group inline-flex items-center justify-between px-6 sm:px-8 py-3 sm:py-4 bg-white border border-slate-200 text-slate-900 rounded-full hover:border-primary-200 hover:bg-slate-50 transition-all duration-300 hover:scale-105"
                >
                  <span className="font-medium text-base sm:text-lg">{secondaryLabel}</span>
                  <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-1 transition-transform" />
                </a>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* Credential belt. Deliberately outside the centred container so it
          runs the full width of the viewport: a band you can see the end of
          is not a band. Three copies per half keeps it continuous on a wide
          screen, where four chips would otherwise leave a visible seam.
          No credentials, no belt: an empty band would only move. */}
      {credentials.length > 0 && (
      <div
        style={{ '--rise-delay': '0.7s' } as React.CSSProperties}
        className="hero-fade relative z-10 mt-12 sm:mt-16"
      >
        <Marquee speed={46} repeat={3}>
          {credentials.map((credential) => (
            <CredentialChip key={credential.label} credential={credential} />
          ))}
        </Marquee>
      </div>
      )}

      {/* Minimal Scroll Indicator */}
      <div
        style={{ '--rise-delay': '1s' } as React.CSSProperties}
        className="hero-fade absolute bottom-32 right-12 hidden md:flex items-center gap-4 z-10"
      >
        <span className="font-mono text-xs tracking-widest text-slate-500 uppercase rotate-90 origin-right translate-x-2">Scroll</span>
        <div className="h-16 w-[1px] bg-slate-200 overflow-hidden">
          <motion.div
            className="h-full w-full bg-slate-900"
            animate={{ y: [-64, 64] }}
            transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
          />
        </div>
      </div>

      {/* Email Capture Modal */}
      <EmailCaptureModal
        isOpen={showEmailModal}
        onClose={() => setShowEmailModal(false)}
      />
    </section>
  );
}
