'use client';

import { motion } from 'framer-motion';
import CmsImage from '@/components/CmsImage';
import { interestIcon, type AboutBenefit, type AboutInterestIcon, type SavedResumeTarget } from '@/lib/content/about';
import { PERSON } from '@/lib/site';
import {
  BookOpen, Camera, Code, Coffee, Dumbbell, Gamepad, Heart, Music, Plane, Sparkles, Tv, User,
  type LucideIcon,
} from 'lucide-react';

const skills = [
  'Azure Cloud', 'DevOps', 'Docker', 'Kubernetes', 'CI/CD',
  'Python', 'JavaScript/TypeScript', 'React', 'Next.js',
  'IoT Solutions', 'AI Integration', 'System Architecture'
];

/** One entry for each name the editor offers; the type fails if one is missing. */
const INTEREST_ICONS: Record<AboutInterestIcon, LucideIcon> = {
  gaming: Gamepad,
  tv: Tv,
  music: Music,
  coffee: Coffee,
  reading: BookOpen,
  travel: Plane,
  photography: Camera,
  fitness: Dumbbell,
  sparkle: Sparkles,
};

export interface AboutContent {
  eyebrow?: string;
  heading?: string;
  bio?: string;
  /** Shown on /resume, not in this section. See `resumeSummary` in lib/resume-view.ts. */
  resume_summary?: string;
  /** The versions of the resume PDF. See `resumeTargets` in lib/resume-view.ts. */
  resume_targets?: SavedResumeTarget[];
  skills?: string[];
  /** "What you get". Never saved or empty: the block is left out. */
  benefits?: AboutBenefit[];
  quote?: { text?: string; attribution?: string };
  interests?: Array<{ label?: string; icon?: string }>;
}

/**
 * Exported because the About editor in /admin seeds its form from these. The
 * editor and this component have to agree on field names, or the CMS writes
 * to keys nothing renders.
 */
export const DEFAULT_ABOUT = {
  eyebrow: 'About Me',
  heading: '',
  bio: "I'm an Engineering Technologist with a passion for cloud architecture and community building.\n\nMy journey in tech is driven by a curiosity to understand how things work and a desire to make them work better for everyone.",
  skills,
  // No start list: a benefit is a claim, and only the owner can make one.
  benefits: [] as AboutBenefit[],
  quote: {
    text: 'Aut inveniam viam aut faciam.',
    attribution: 'I shall either find a way or make one',
  },
  interests: [
    { label: 'Gaming', icon: 'gaming' },
    { label: 'Sci-Fi Series', icon: 'tv' },
    { label: 'Music', icon: 'music' },
    { label: 'Coffee', icon: 'coffee' },
  ],
};

export default function AboutSection({ content, settings }: { content?: AboutContent, settings?: any }) {
  // Defaults are for a field that was never saved. An empty text, list or
  // quote was cleared by the owner, so its block is left out.
  const bio = content?.bio ?? DEFAULT_ABOUT.bio;
  const skillsList = content?.skills ?? skills;
  const benefits = (content?.benefits ?? DEFAULT_ABOUT.benefits).filter((item) => item.title?.trim() || item.text?.trim());
  const eyebrow = content?.eyebrow ?? DEFAULT_ABOUT.eyebrow;
  const heading = content?.heading?.trim();
  const quote = content?.quote ?? DEFAULT_ABOUT.quote;
  const interestList = (content?.interests ?? DEFAULT_ABOUT.interests).map((item) => ({
    label: item.label || '',
    icon: INTEREST_ICONS[interestIcon(item.icon)],
  }));
  const profilePhoto = settings?.profile_photo_url;

  return (
    <section id="about" className="py-16 md:py-24 bg-white relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left Column - Image/Profile */}
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="relative"
          >
            <div className="aspect-square rounded-2xl overflow-hidden bg-slate-100 relative mb-8 shadow-2xl shadow-slate-200/50">
              {profilePhoto ? (
                <CmsImage
                  src={profilePhoto}
                  alt={`Portrait of ${PERSON.name}`}
                  sizes="(min-width: 1280px) 584px, (min-width: 1024px) 46vw, calc(100vw - 48px)"
                  className="object-cover"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-slate-300">
                  <User size={64} />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-tr from-primary-500/10 to-transparent pointer-events-none" />
            </div>
            
            {/* Quote Card */}
            {quote.text?.trim() && (
              <div className="absolute -bottom-8 -right-8 max-w-xs bg-white p-6 rounded-xl shadow-xl border border-slate-100 hidden md:block">
                <p className="font-serif italic text-slate-700 mb-2">
                  &quot;{quote.text}&quot;
                </p>
                {quote.attribution && (
                  <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">
                    {quote.attribution}
                  </p>
                )}
              </div>
            )}
          </motion.div>

          {/* Right Column - Content */}
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
          >
            {eyebrow && (
            <div className="flex items-center gap-2 mb-4">
              <span className="h-px w-8 bg-primary-500" />
              <span className="text-primary-600 font-medium uppercase tracking-wider text-sm">{eyebrow}</span>
            </div>
            )}

            {/* A heading set in the CMS renders plain; with the field empty
                the original two-tone sentence stands, so clearing it in the
                editor never leaves a bare section. */}
            <h2 className="font-display text-3xl md:text-4xl font-bold text-slate-900 mb-6">
              {heading || (
                <>
                  Bridging the gap between <span className="text-primary-600">Complex Systems</span> and <span className="text-primary-600">Human Experience</span>.
                </>
              )}
            </h2>

            {bio && (
            <div className="space-y-6 text-slate-600 text-base md:text-lg leading-relaxed mb-8 whitespace-pre-line">
              {bio}
            </div>
            )}

            {/* What you get. It has the look of the two blocks under it. */}
            {benefits.length > 0 && (
              <div className="mb-10">
                <h3 className="font-display text-xl font-bold text-slate-900 mb-4">What you get</h3>
                <ul className="space-y-3 text-slate-600 text-base md:text-lg leading-relaxed">
                  {benefits.map((item, index) => (
                    <li key={index}>
                      {item.title && <strong className="font-semibold text-slate-900">{item.title}</strong>}
                      {item.title && item.text ? ' ' : ''}
                      {item.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Skills */}
            {skillsList.length > 0 && (
              <div className="mb-10">
                <h3 className="font-display text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <Code size={20} className="text-primary-500" />
                  Technical Expertise
                </h3>
                <div className="flex flex-wrap gap-2">
                  {skillsList.map((skill: string) => (
                    <span key={skill} className="badge">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Personal Interests */}
            {interestList.length > 0 && (
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <Heart size={20} className="text-primary-500" />
                  Beyond Tech
                </h3>
                <div className={`flex gap-6 ${interestList.length > 4 ? 'flex-wrap' : ''}`}>
                  {interestList.map((item, index) => (
                    <div key={index} className="flex flex-col items-center gap-2 text-slate-500 hover:text-primary-600 transition-colors group">
                      <div className="p-3 rounded-full bg-slate-50 group-hover:bg-primary-50 transition-colors">
                        <item.icon size={20} />
                      </div>
                      <span className="text-xs font-medium">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
