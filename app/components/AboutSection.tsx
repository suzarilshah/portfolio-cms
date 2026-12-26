import { Fragment } from 'react';
import {
  BookOpen, Camera, Coffee, Dumbbell, Gamepad, Music, Plane, Sparkles, Tv,
  type LucideIcon,
} from 'lucide-react';
import { ListHeading, SectionHeading } from '@/components/layout/SectionFrame';
import { interestIcon, type AboutInterestIcon } from '@/lib/content/about';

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
  skills?: string[];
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

export default function AboutSection({ content }: { content?: AboutContent }) {
  const bio = content?.bio || DEFAULT_ABOUT.bio;
  const eyebrow = content?.eyebrow || DEFAULT_ABOUT.eyebrow;
  const heading = content?.heading?.trim();
  // Defaults are for a field that was never saved. An empty list or quote was
  // cleared by the owner, so its block is left out.
  const skillsList = content?.skills ?? skills;
  const quote = content?.quote ?? DEFAULT_ABOUT.quote;
  const interests = content?.interests ?? DEFAULT_ABOUT.interests;

  return (
    <section id="about" className="river py-12 sm:py-16">
      {/* Without a heading of its own, the section is called by its short name. */}
      <SectionHeading title={heading || eyebrow} eyebrow={heading ? eyebrow : undefined} className="mb-8" />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)] lg:gap-20">
        <div>
          <div className="max-w-[65ch] whitespace-pre-line text-pretty text-lead">{bio}</div>
          {quote.text?.trim() && (
            <blockquote className="mt-10 max-w-[52ch]">
              <p className="text-pretty text-heading font-semibold text-ink">“{quote.text}”</p>
              {quote.attribution && <footer className="mt-1 text-note text-muted">{quote.attribution}</footer>}
            </blockquote>
          )}
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-10 sm:grid-cols-2 lg:grid-cols-1">
          {skillsList.length > 0 && (
            <div>
              <ListHeading>Technical Expertise</ListHeading>
              <ul className="columns-2 gap-4">
                {skillsList.map((skill) => (
                  <li key={skill} className="break-inside-avoid pb-1.5">
                    {/* A long pair such as "JavaScript/TypeScript" can break after the slash. */}
                    {skill.split('/').map((part, index) => (
                      <Fragment key={index}>
                        {index > 0 && <>/<wbr /></>}
                        {part}
                      </Fragment>
                    ))}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {interests.length > 0 && (
            <div>
              <ListHeading>Beyond Tech</ListHeading>
              <ul className="flex flex-wrap gap-x-6 gap-y-2">
                {interests.map((item, index) => {
                  const Icon = INTEREST_ICONS[interestIcon(item.icon)];
                  return (
                    <li key={index} className="flex items-center gap-2">
                      <Icon size={18} className="text-muted" aria-hidden />
                      {item.label}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
