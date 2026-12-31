import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const getSections = vi.hoisted(() => vi.fn());
vi.mock('@/lib/site-data', () => ({ getSections, getBadges: async () => [], getSettings: async () => ({}), getProjects: async () => [] }));

import Home from '@/app/page';
import AboutSection, { DEFAULT_ABOUT } from '@/app/components/AboutSection';
import CommunitySection from '@/app/components/CommunitySection';
import ExperienceSection from '@/app/components/ExperienceSection';
import HeroSection from '@/app/components/HeroSection';
import Navigation from '@/app/components/Navigation';
import GridBackground from '@/components/GridBackground';
import ProjectsGrid from '@/components/ProjectsGrid';
import { ABOUT_INTEREST_ICONS, interestIcon } from '@/lib/content/about';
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
    const page = html(<HeroSection content={content} settings={{ has_resume_file: true }} />);
    expect(page).toContain('Download Resume');
    expect(page).not.toContain('Read the blog');
  });

  it('show the year of a credential that has no issuer', () => {
    const chip = (credential: object) => html(<HeroSection content={{ credentials: [{ label: 'MVP', ...credential }] }} />);
    expect(chip({ since: '2023' })).toContain('>2023<');
    expect(chip({ since: '2023', issuer: 'Microsoft' })).toContain('>Microsoft · 2023<');
  });

  it('skip blank rotating phrases, in the save and in the preview', () => {
    const typing_phrases = ['Architect', '', '  '];
    expect(saved('hero', { typing_phrases }).typing_phrases).toEqual(['Architect']);
    expect(html(<HeroSection content={{ typing_phrases }} />)).toContain('<span class="sr-only">Architect</span>');
    expect(html(<HeroSection content={{ typing_phrases: [''] }} />)).not.toContain('typing-cursor');
  });

  it('say the name once in the main heading', () => {
    const hidden = '<span class="sr-only">Muhammad Suzaril Shah: </span>';
    expect(html(<HeroSection content={{ headline: 'Cloud and AI Solutions' }} />)).toContain(hidden + 'Cloud and AI Solutions</h1>');
    for (const headline of ['Suzaril Shah, Cloud and AI Engineer', 'I am SUZARILSHAH', 'Muhammad Suzaril Shah builds']) {
      expect(html(<HeroSection content={{ headline }} />)).not.toContain(hidden);
    }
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
    for (const text of ['Technical Expertise', 'Beyond Tech', '&quot;', 'Someone']) expect(page).not.toContain(text);
  });

  it('show the saved benefits above the skills, and no block for none', () => {
    const content = saved('about', { benefits: [{ title: 'One engineer.', text: 'Three clouds.' }, { title: ' ', text: '' }] });
    expect(content.benefits).toEqual([{ title: 'One engineer.', text: 'Three clouds.' }]);
    const page = html(<AboutSection content={content} />);
    expect(page).toContain('<strong class="font-semibold text-slate-900">One engineer.</strong> Three clouds.');
    expect(page.indexOf('What you get')).toBeLessThan(page.indexOf('Technical Expertise'));

    expect(html(<AboutSection content={{}} />)).not.toContain('What you get');
    expect(saved('about', { benefits: [] })).toEqual({ benefits: [] });
    expect(html(<AboutSection content={{ benefits: [] }} />)).not.toContain('What you get');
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
    expect(empty.match(/<a /g)).toHaveLength(2); // The logo and the Resume button.
    expect(empty).toContain('href="/resume"');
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

describe('background grid', () => {
  const grid = (gridIntensity?: number) =>
    html(<GridBackground gridIntensity={gridIntensity} />).match(/grid-pattern[^"]*?opacity:([\d.]+)/)?.[1];

  it('follows the slider from nothing to full', () => {
    expect([0, 55, 100].map(grid)).toEqual(['0', '0.7', '1']);
    expect(grid()).toBe('0.7');
  });
});

describe('event details', () => {
  const detail = (link?: string) => {
    const event = { id: 1, title: 'Talk', topic: 'Agents', venue: 'Penang', date: '2026', link };
    return html(<CommunitySection content={{ communityEvents: [event] }} />).match(/<span class="([^"]*)">Agents · Penang/)?.[1];
  };

  it('stay visible in a row that a keyboard cannot reach', () => {
    expect(detail()).not.toContain('sr-only');
    expect(detail('https://x.example')).toContain('lg:group-focus-visible:not-sr-only');
  });
});

describe('experience phrases', () => {
  const page = (content: object) => html(<ExperienceSection content={content} />);

  it('type the saved phrases, and a default when none was ever saved', () => {
    expect(page({ typing_phrases: ['Payments'] })).toContain('<span class="sr-only">Payments</span>');
    expect(page({})).toContain('typing-cursor');
  });

  it('leave the row out when the list was cleared or switched off', () => {
    expect(page({ typing_phrases: [] })).not.toContain('typing-cursor');
    expect(page({ typing_phrases: ['Payments'], show_typing_effect: false })).not.toContain('typing-cursor');
  });

  it('take server-read talks without a loading state', () => {
    const text = html(<CommunitySection initialSessions={[{ title: 'Agents at scale', link: 'https://sessionize.com/s/x' }]} />);
    expect(text).toContain('Agents at scale');
  });
});
