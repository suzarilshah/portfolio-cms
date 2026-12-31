import { describe, it, expect } from 'vitest';
import { projectDescription } from '@/lib/seo/project';
import { FAQ_DESCRIPTION } from '@/lib/faq';
import { PERSON } from '@/lib/site';
import type { ProjectRow } from '@/lib/projects';

// Bing asks for 150 to 160 characters and reports a short description as an error.
const project = (fields: Partial<ProjectRow>): ProjectRow => ({
  id: 1,
  title: 'Octo',
  tagline: null,
  challenge: null,
  solution: null,
  impact: [],
  technologies: [],
  category: null,
  icon_name: null,
  year: null,
  link: null,
  project_url: null,
  thumbnail_url: null,
  snapshot_url: null,
  has_snapshot: null,
  ...fields,
});

describe('project meta description', () => {
  it('completes a short tagline with the saved year, author and tools', () => {
    const text = projectDescription(
      project({ tagline: 'Make videos from scripts.', year: '2025', technologies: ['NextJS', 'React', 'Postgresql', 'Appwrite'] })
    );
    expect(text).toBe(`Make videos from scripts. A 2025 project by ${PERSON.name}, built with NextJS, React, Postgresql and Appwrite.`);
  });

  it('adds only as much as fits in 160 characters', () => {
    const tagline = `${'Tracks money for a household. '.repeat(4).trim()}`; // 119 characters
    const text = projectDescription(project({ tagline, year: '2025', technologies: ['NextJS', 'React'] }));
    expect(text.startsWith(tagline)).toBe(true);
    expect(text).toContain(PERSON.name);
    expect(text.length).toBeGreaterThan(tagline.length);
    expect(text.length).toBeLessThanOrEqual(160);
  });

  it('leaves a tagline alone when it is long enough', () => {
    const tagline = 'x'.repeat(150);
    expect(projectDescription(project({ tagline }))).toBe(tagline);
  });

  it('never repeats a full stop and works without a year', () => {
    expect(projectDescription(project({ tagline: 'Short tagline' }))).toBe(`Short tagline. A project by ${PERSON.name}.`);
  });

  it('cuts the challenge at a word when there is no tagline', () => {
    const text = projectDescription(project({ challenge: 'word '.repeat(80) }));
    expect(text.length).toBeLessThanOrEqual(160);
    expect(text.endsWith('word…')).toBe(true);
  });

  it('still says something for an empty project', () => {
    expect(projectDescription(project({}))).toBe(`Octo, a project by ${PERSON.name}.`);
  });
});

describe('FAQ meta description', () => {
  it('is 150 to 160 characters', () => {
    const length = FAQ_DESCRIPTION.length;
    expect(length).toBeGreaterThanOrEqual(150);
    expect(length).toBeLessThanOrEqual(160);
  });
});
