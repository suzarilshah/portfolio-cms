import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const getSections = vi.hoisted(() => vi.fn());
vi.mock('@/lib/site-data', () => ({ getSections, getBadges: async () => [], getSettings: async () => ({}), getProjects: async () => [] }));

import Home from '@/app/page';
import AboutSection, { DEFAULT_ABOUT } from '@/app/components/AboutSection';
import CommunitySection from '@/app/components/CommunitySection';
import ContactSection from '@/app/components/ContactSection';
import ExperienceSection from '@/app/components/ExperienceSection';
import HeroSection from '@/app/components/HeroSection';
import Navigation from '@/app/components/Navigation';
import GridBackground from '@/components/GridBackground';
import ProjectsGrid from '@/components/ProjectsGrid';
import { ABOUT_INTEREST_ICONS, interestIcon } from '@/lib/content/about';
import { DEFAULT_CONTACT } from '@/lib/content/contact';
import { SecurityValidator } from '@/lib/security/validation';

const html = (node: ReactElement) => renderToStaticMarkup(node);
const saved = (key: string, content: unknown) =>
  (SecurityValidator.validateSectionContent(key, content) as any).sanitized.content;

// Every field that the CMS offers must change the page.
describe('hero fields', () => {
  it('draw the saved buttons', () => {
    const page = html(
      <HeroSection
        content={{
          primary_cta: { label: 'Talk to me', href: '#talk' },
          secondary_cta: { label: 'Read the blog', href: 'https://blog.example' },
        }}
      />
    );
    expect(page).toMatch(/<a href="#talk" class[^>]*><span[^>]*>Talk to me</);
    expect(page).toMatch(/<a href="https:\/\/blog\.example" target="_blank" rel="noopener noreferrer"[^>]*><span[^>]*>Read the blog</);
  });

  it('use the default for a part of a button that is empty', () => {
    const page = html(<HeroSection content={{ primary_cta: { label: 'Talk to me' } }} />);
    expect(page).toMatch(/<a href="#contact" class[^>]*><span[^>]*>Talk to me</);
    expect(page).toMatch(/<a href="#experience" class[^>]*><span[^>]*>View Expertise</);
  });

  it('keep the resume download in place of the second button', () => {
    const content = { secondary_cta: { label: 'Read the blog', href: '#blog' } };
    const page = html(<HeroSection content={content} settings={{ resume_url: 'https://x.example/cv.pdf' }} />);
    expect(page).toContain('Download Resume');
    expect(page).not.toContain('Read the blog');
  });

  it('show the year of a credential that has no issuer', () => {
    const chip = (credential: object) => html(<HeroSection content={{ credentials: [{ label: 'MVP', ...credential }] }} />);
    expect(chip({ since: '2023' })).toContain('>2023<');
    expect(chip({ since: '2023', issuer: 'Microsoft' })).toContain('>Microsoft · 2023<');
  });

  it('list the focus phrases once, without blank ones or a credential again', () => {
    const typing_phrases = ['Architect', '', '  ', 'docker captain'];
    const credentials = [{ label: 'Docker Captain' }];
    expect(saved('hero', { typing_phrases }).typing_phrases).toEqual(['Architect', 'docker captain']);
    const page = html(<HeroSection content={{ typing_phrases, credentials }} />);
    expect(page.match(/aria-label="Focus".*?<\/ul>/)?.[0].match(/<li/g)).toHaveLength(1);
    expect(page).toContain('<li>Architect</li>');
    expect(html(<HeroSection content={{ typing_phrases: [''] }} />)).not.toContain('aria-label="Focus"');
  });

  it('name the person in the heading, and claim a job only when one is saved', () => {
    const heading = (identity: object) => html(<HeroSection settings={{ identity }} />);
    expect(heading({ name: 'Ada', job_title: 'Engineer', employer: 'Acme', locality: 'Penang' })).toMatch(/<h1.*Ada.*<\/h1>.*Engineer at Acme, Penang/);
    expect(heading({ name: 'Ada', locality: 'Penang' })).not.toContain('Penang');
  });
});

describe('about fields', () => {
  it('show the defaults when nothing was saved', () => {
    const page = html(<AboutSection content={{}} />);
    for (const text of ['Technical Expertise', 'Beyond Tech', DEFAULT_ABOUT.quote.text]) expect(page).toContain(text);
  });

  it('stay empty after the owner empties them', () => {
    const content = saved('about', { skills: [], interests: [], quote: { text: '', attribution: 'Someone' } });
    expect(content).toEqual({ skills: [], interests: [], quote: { text: '' } });
    const page = html(<AboutSection content={content} />);
    for (const text of ['Technical Expertise', 'Beyond Tech', '“', 'Someone']) expect(page).not.toContain(text);
  });

  it('draw a different icon for each choice in the editor', () => {
    const icons = ABOUT_INTEREST_ICONS.map((icon) => {
      const content = saved('about', { interests: [{ label: 'It', icon }] });
      expect(content.interests).toEqual([{ label: 'It', icon }]);
      return html(<AboutSection content={content} />).split('Beyond Tech')[1];
    });
    expect(new Set(icons).size).toBe(ABOUT_INTEREST_ICONS.length);
  });

  it('read the older icon names', () => {
    expect(['Gamepad', 'Tv', 'Music', 'Coffee', 'Nope', undefined].map(interestIcon)).toEqual([
      'gaming', 'tv', 'music', 'coffee', 'sparkle', 'sparkle',
    ]);
  });
});

describe('work header', () => {
  const project = { id: 1, title: 'P', category: 'C', technologies: [], impact: [] } as any;

  it('shows the eyebrow and the intro as two texts', () => {
    const page = html(<ProjectsGrid projects={[project]} eyebrow="Selected" description="An intro." />);
    expect(page).toContain('>Selected</p>');
    expect(page).toContain('>An intro.</p>');
  });

  it('shows no intro when the intro is empty', () => {
    const content = saved('projects', { eyebrow: 'Selected', title: 'T', description: '' });
    // Kept in the save, or the editor would fill in its starting text again.
    expect(content.description).toBe('');
    const page = html(<ProjectsGrid projects={[project]} {...content} />);
    expect(page.match(/Selected/g)).toHaveLength(1);
  });
});

describe('menu', () => {
  it('uses the standard links only when none were ever saved', () => {
    expect(html(<Navigation settings={{ nav_items: null }} />)).toContain('>Publications</a>');
    const empty = html(<Navigation settings={{ nav_items: [] }} />);
    expect(empty.match(/<a /g)).toHaveLength(2); // The skip link and the logo.
    expect(empty).not.toContain('Open menu');
  });
});

describe('the #home link', () => {
  it('has a target when the hero is hidden, and only then', async () => {
    const hasTarget = async (is_visible: boolean) => {
      getSections.mockResolvedValue([
        { section_key: 'hero', content: {}, is_visible },
        { section_key: 'about', content: {}, is_visible: true },
      ]);
      const page = await Home();
      return page.props.children.some((child: any) => child?.props?.id === 'home');
    };
    expect(await hasTarget(false)).toBe(true);
    expect(await hasTarget(true)).toBe(false);
  });
});

describe('background', () => {
  const style = (props: object) => html(<GridBackground {...props} />);
  const strength = (intensity?: number) => style({ intensity }).match(/hero-grid"[^>]*?opacity:([\d.]+)/)?.[1];

  it('follows the slider from nothing to full', () => {
    expect([0, 55, 100].map(strength)).toEqual(['0', '0.7', '1']);
    expect(strength()).toBe('0.7');
  });

  it('changes with each pattern and each colour', () => {
    const patterns = ['none', 'dots', 'cubes', 'circuit', 'texture', 'hexagons', 'topography'];
    expect(new Set(patterns.map((pattern) => style({ pattern }))).size).toBe(patterns.length);
    expect(style({ color: 'emerald' })).not.toBe(style({ color: 'indigo' }));
  });
});

describe('events', () => {
  const page = (event: object, today = '2026-06-15') =>
    html(<CommunitySection today={today} content={{ communityEvents: [{ id: 1, title: 'Talk', ...event }] }} />);

  it('show the topic and the venue without a hover', () => {
    for (const link of [undefined, 'https://x.example']) {
      const text = page({ topic: 'Agents', role: 'Speaker', venue: 'Penang', link });
      expect(text).toContain('>Agents</p>');
      expect(text).toContain('>Speaker, Penang</p>');
    }
  });

  it('stop being upcoming when their date is over', () => {
    const upcoming = (date: string) => page({ type: 'upcoming', date }).includes('Upcoming');
    expect(['2025', 'May 2026', 'June 2026', '2026', 'March 2027'].map(upcoming)).toEqual([false, false, true, true, true]);
  });
});

describe('contact fields', () => {
  const page = (content: object) => html(<ContactSection content={saved('contact', content)} />);

  it('draw the saved heading and intro', () => {
    const text = page({ eyebrow: 'Hire me', heading: 'Tell me more.', description: 'Open to work.' });
    for (const part of ['>Hire me</p>', '>Tell me more.</h2>', '>Open to work.</p>']) expect(text).toContain(part);
  });

  it('use a default for a field that was never saved, and nothing for an empty one', () => {
    expect(html(<ContactSection content={{}} />)).toContain('>GitHub</a>');
    const text = page({ github: '', bookingUrl: '', heading: '' });
    expect(text).not.toContain('>GitHub</a>');
    expect(text).not.toContain('Book a call');
    expect(text).toContain(DEFAULT_CONTACT.heading.replace("'", '&#x27;'));
  });

  it('read the older names', () => {
    const text = html(<ContactSection content={{ title: 'Old', subtitle: 'Row', booking_url: 'https://book.example' }} />);
    for (const part of ['>Old</h2>', '>Row</p>', 'https://book.example']) expect(text).toContain(part);
  });
});

describe('experience fields', () => {
  const role = { company: 'Acme', role: 'Lead', period: '2022-2024', description: 'x'.repeat(400), tags: [] };

  it('show each role, the whole text and the facts of a project', () => {
    const content = {
      work_experience: [role],
      project_management: [{ ...role, team_size: '12', budget: '$1M', tools: ['Jira'], methodologies: ['Scrum'], key_achievements: ['Shipped'] }],
    };
    const text = html(<ExperienceSection content={content} />);
    for (const part of ['2022–2024', role.description, '>12<', '>$1M<', '>Jira<', '>Scrum<', '>Shipped<']) expect(text).toContain(part);
  });

  it('show the focus line unless it is switched off', () => {
    const content = { typing_phrases: ['Cloud', ' '] };
    expect(html(<ExperienceSection content={content} />)).toContain('>Cloud</p>');
    expect(html(<ExperienceSection content={{ ...content, show_typing_effect: false }} />)).not.toContain('>Cloud</p>');
  });
});
