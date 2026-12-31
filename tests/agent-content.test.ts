import { describe, expect, it } from 'vitest';
import { DEFAULT_HERO } from '@/app/components/HeroSection';
import { sectionToMarkdown } from '@/lib/agent-content';
import { heroForEditor } from '@/lib/content/hero';

describe('agent text', () => {
  const hero = {
    headline: 'Cloud and AI',
    subheadline: 'Engineering Technologist',
    tagline: 'Old default line',
    curved_text: 'SHAH',
    curved_text_repeat: 3,
    description: 'I bridge the gap.',
    primary_cta: { label: 'Talk to me now!', href: '#contact' },
    secondary_cta: { label: 'See the work', href: '#projects' },
    credentials: [{ label: 'Docker Captain', issuer: 'Docker Inc.' }],
  };

  it('keeps the facts of the hero', () => {
    const text = sectionToMarkdown(hero);
    for (const fact of ['Cloud and AI', 'Engineering Technologist', 'I bridge the gap.', 'Docker Captain']) {
      expect(text).toContain(fact);
    }
  });

  it('leaves out buttons and decoration', () => {
    const text = sectionToMarkdown(hero);
    expect(text).not.toMatch(/cta|Talk to me|See the work|SHAH|curved/i);
  });

  it('keeps a button that leads to another site', () => {
    const text = sectionToMarkdown({ secondary_cta: { label: 'Read the blog', href: 'https://blog.example' } });
    expect(text).toBe('Read the blog: <https://blog.example>');
  });

  it('leaves out the line above a heading and the size of a list', () => {
    const text = sectionToMarkdown({
      eyebrow: 'Selected work',
      title: 'Systems I have shipped',
      blog: { blogUrl: 'https://blog.example', maxPosts: 6 },
    });
    expect(text).toContain('Systems I have shipped');
    expect(text).toContain('https://blog.example');
    expect(text).not.toMatch(/Selected work|Max posts/i);
  });

  // The page shows the tagline only for a row that has no subheadline at all.
  // A subheadline that the owner emptied shows nothing, so the tagline stays out.
  it('gives the tagline only when the page shows it', () => {
    const { subheadline: _none, ...oldRow } = hero;
    expect(sectionToMarkdown(hero)).not.toContain('Old default line');
    expect(sectionToMarkdown(oldRow)).toContain('Old default line');
    expect(sectionToMarkdown({ ...hero, subheadline: '' })).not.toContain('Old default line');
  });
});

describe('hero editor', () => {
  it('never saves a tagline that the owner cannot see', () => {
    const content = heroForEditor({ subheadline: 'Mine', tagline: 'Old default line' });
    expect(content).toEqual({ subheadline: 'Mine' });
  });

  it('moves an old tagline into the field on the screen', () => {
    expect(heroForEditor({ tagline: 'From an old row' })).toEqual({ subheadline: 'From an old row' });
    // An emptied strapline is the owner's choice. The old line does not come back.
    expect(heroForEditor({ subheadline: '', tagline: 'From an old row' })).toEqual({ subheadline: '' });
  });

  it('starts an unsaved hero with the line that the page shows', () => {
    expect(heroForEditor({}).subheadline).toBe(DEFAULT_HERO.subheadline);
  });
});
