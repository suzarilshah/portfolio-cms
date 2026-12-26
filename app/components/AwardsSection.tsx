'use client';

import { useState } from 'react';
import CmsImage from '@/components/CmsImage';
import { ListHeading, SectionHeading } from '@/components/layout/SectionFrame';
import Ledger, { ShowAll } from '@/components/public/Ledger';
import TextLink from '@/components/public/TextLink';
import { parseBadge } from '@/lib/badges';

const defaultAwards = [
  {
    title: 'Microsoft AI & Azure MVP',
    issuer: 'Microsoft',
    year: '2024',
    description: 'Awarded for exceptional technical leadership and community contributions in AI and Cloud Computing.',
    icon: 'trophy',
    link: 'https://mvp.microsoft.com/'
  },
  {
    title: 'Docker Captain',
    issuer: 'Docker',
    year: '2024',
    description: 'Recognized as a community leader and expert in containerization technologies.',
    icon: 'trophy',
    link: 'https://www.docker.com/community/captains'
  },
  {
    title: 'Windows Insider MVP',
    issuer: 'Microsoft',
    year: '2023',
    description: 'Honored for valuable feedback and advocacy within the Windows Insider community.',
    icon: 'award'
  },
  {
    title: 'Gold Student Ambassador',
    issuer: 'Microsoft',
    year: '2022',
    description: 'Highest tier of student ambassadorship, leading global student initiatives.',
    icon: 'star'
  },
  {
    title: 'Runner Up (Top 4 Asia)',
    issuer: 'Microsoft Imagine Cup',
    year: '2022',
    description: 'Global finalist for innovative IoT solution "Smart Aquaponics".',
    icon: 'medal'
  },
  {
    title: 'ITEX Silver Medal',
    issuer: 'International Technology Expo',
    year: '2021',
    description: 'International recognition for automated sustainable agriculture systems.',
    icon: 'medal'
  }
];

interface AwardItem {
  title: string;
  issuer: string;
  year: string;
  description: string;
  icon: string;
  link?: string;
}

interface AwardsContent {
  title?: string;
  subtitle?: string;
  items?: AwardItem[];
}

const VISIBLE_AWARDS = 5;
const VISIBLE_BADGES = 6;

export interface Badge {
  id: number;
  badge_id: string;
  title?: string | null;
  image_url?: string | null;
}

/** Each certification links to its page at Credly, where a reader can check it. */
function Certifications({ badges }: { badges: Badge[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ul className="grid gap-x-10 border-b border-rule sm:grid-cols-2 lg:grid-cols-3">
        {badges.map((badge, index) => {
          const { name, issuer } = parseBadge(badge.title);
          return (
            <li key={badge.id} hidden={!open && index >= VISIBLE_BADGES} className="flex items-center gap-4 border-t border-rule py-4">
              {badge.image_url && (
                <span className="relative size-14 shrink-0">
                  <CmsImage src={badge.image_url} alt="" sizes="56px" className="object-contain" />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-pretty font-semibold leading-snug text-ink">
                  <TextLink href={`https://www.credly.com/badges/${encodeURIComponent(badge.badge_id)}`}>
                    {name || 'Credly badge'}
                  </TextLink>
                </p>
                {issuer && <p className="mt-0.5 text-note text-muted">{issuer}</p>}
              </div>
            </li>
          );
        })}
      </ul>
      {badges.length > VISIBLE_BADGES && (
        <ShowAll open={open} total={badges.length} noun="certifications" onToggle={() => setOpen(!open)} />
      )}
    </>
  );
}

/** `badges` holds only the ones in force: `app/page.tsx` removes the expired ones. */
export default function AwardsSection({ badges, content }: { badges?: Badge[]; content?: AwardsContent }) {
  const items = content?.items || defaultAwards;

  return (
    <section id="awards" className="river py-12 sm:py-16">
      <SectionHeading
        title={content?.title || 'Global Recognition'}
        standfirst={
          content?.subtitle ||
          'Acknowledged by industry giants for technical innovation, community leadership, and engineering excellence.'
        }
      />

      <Ledger
        noun="awards"
        visible={VISIBLE_AWARDS}
        items={items.map((award) => ({
          when: award.year,
          body: (
            <>
              <h3 className="text-pretty text-heading font-bold text-ink">
                {award.link ? <TextLink href={award.link}>{award.title}</TextLink> : award.title}
              </h3>
              {award.issuer && <p className="mt-0.5 font-semibold text-ink">{award.issuer}</p>}
            </>
          ),
          aside: award.description && <p>{award.description}</p>,
        }))}
      />

      {badges && badges.length > 0 && (
        <div className="mt-14">
          <ListHeading>Certifications</ListHeading>
          <Certifications badges={badges} />
        </div>
      )}
    </section>
  );
}
