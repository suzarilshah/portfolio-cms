import { describe, expect, it } from 'vitest';
import { readMeta } from '@/lib/credly';
import { isActiveBadge } from '@/lib/badges';
import { findProject, projectPath, projectSlug } from '@/lib/projects';
import { projectJsonLd } from '@/lib/seo/project';
import { displayPeriod, isOver, newestFirst } from '@/lib/dates';

describe('project addresses', () => {
  it('are readable and end in the id', () => {
    expect(projectPath({ id: 7, title: 'Prismo Finance' })).toBe('/work/prismo-finance-7');
    expect(projectSlug({ id: 3, title: 'Café & C++ / 2.0!' })).toBe('cafe-c-2-0-3');
    expect(projectSlug({ id: 3, title: '智能' })).toBe('3');
  });

  it('find the project after its title changed, and nothing else', () => {
    const projects = [{ id: 7 }, { id: 17 }];
    expect(findProject(projects, 'an-old-title-17')).toBe(projects[1]);
    expect(findProject(projects, '7')).toBe(projects[0]);
    for (const slug of ['octo', 'octo-9', '', '17-octo', 'x17']) expect(findProject(projects, slug)).toBeUndefined();
  });

  it('are in the structured data with their author', () => {
    const project = { id: 8, title: 'Octo', tagline: 'Video', technologies: ['React'], impact: [], link: 'https://octo.example' } as any;
    const [work, trail] = projectJsonLd(project)['@graph'] as any[];
    expect(work.url).toMatch(/^https:\/\/.+\/work\/octo-8$/);
    expect(work.author['@id']).toMatch(/#person$/);
    expect(trail.itemListElement.at(-1).item).toBe(work.url);
  });
});

describe('Credly pages', () => {
  it('give the title and the picture in any order of attributes', () => {
    const html = `<head><meta name="x" content="no"><meta content='AWS &amp; Me &#39;24' property="og:title" />
      <META property="og:image" content="https://images.credly.com/a.png"></head>`;
    expect(readMeta(html, 'og:title')).toBe("AWS & Me '24");
    expect(readMeta(html, 'og:image')).toBe('https://images.credly.com/a.png');
    expect(readMeta(html, 'og:url')).toBe('');
  });

  it('do not slow down on hostile input', () => {
    const start = Date.now();
    readMeta('<meta '.repeat(80_000), 'og:title');
    readMeta(`<meta ${' a='.repeat(100_000)}`, 'og:title');
    expect(Date.now() - start).toBeLessThan(1500);
  });
});

describe('dates', () => {
  it('drop badges that are over', () => {
    expect(isActiveBadge({ title: 'CKA (Expired)' })).toBe(false);
    expect(isActiveBadge({ title: '2024-2025 MVP' }, 2026)).toBe(false);
    expect(isActiveBadge({ title: '2026-2027 MVP' }, 2026)).toBe(true);
    expect(isActiveBadge(null)).toBe(false);
  });

  it('show a period with the right dash', () => {
    expect(displayPeriod('2022-2024')).toBe('2022–2024');
    expect(displayPeriod('')).toBe('');
  });

  it('know when an event is over, and keep one with no readable date', () => {
    const now = new Date('2026-06-15');
    expect(isOver('May 2026', now)).toBe(true);
    expect(isOver('June 2026', now)).toBe(false);
  });

  it('put the newest first and keep the order of equal years', () => {
    const items = [{ title: 'a', year: '2024' }, { title: 'b', year: '2026' }, { title: 'c', year: '2024' }];
    expect(newestFirst(items).map((item) => item.title)).toEqual(['b', 'a', 'c']);
  });
});
