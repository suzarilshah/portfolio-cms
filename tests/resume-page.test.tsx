import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const data = vi.hoisted(() => ({ content: {} as Record<string, any>, settings: {} as Record<string, any> }));
vi.mock('@/lib/site-data', () => ({
  getSettings: async () => data.settings,
  getVisibleContent: async () => data.content,
  getProjects: async () => [],
  getBadges: async () => [],
  getLastModified: async () => undefined,
}));

import Navigation from '@/app/components/Navigation';
import ResumePage, { generateMetadata } from '@/app/resume/page';
import sitemap from '@/app/sitemap';
import { RESUME_ARTICLES, RESUME_URL, buildResumeView, resumeJsonLd } from '@/lib/resume-view';
import { LD_IDS, PERSON } from '@/lib/site';

const project = { id: 8, title: 'Octo', tagline: 'Video from a script.', year: '2025' } as any;
const badge = (name: string) => ({ title: `${name} was issued by Issuer to Someone.`, badge_id: 'abc' });
const source = {
  settings: { identity: { job_title: 'Engineer', employer: 'Swift', locality: 'Kuala Lumpur' } },
  content: {
    hero: { credentials: [{ label: 'Docker Captain', issuer: 'Docker Inc.' }] },
    about: { bio: '<p>Builds cloud systems.</p>', skills: ['Docker', 'Azure'] },
    experience: {
      work_experience: [{ role: 'Engineer', company: 'Swift', location: 'Kuala Lumpur', period: '2025 - Present', description: 'Runs payments.' }],
      project_management: [{ role: 'Lead', company: 'Lab', period: '2022-2024' }],
    },
    education: { items: [{ degree: 'MEng', institution: 'UniKL', period: '2023 - 2025' }] },
    awards: { items: [{ title: 'Docker Captain', issuer: 'Docker', year: '2024' }] },
    publications: {
      journals: [{ title: 'Paper', publisher: 'IEEE', date: '2022', link: 'https://ieee.example/1' }],
      articles: Array.from({ length: RESUME_ARTICLES + 3 }, (_, i) => ({ title: `Article ${i + 1}`, date: '2025' })),
    },
    projects: {},
  },
  projects: [project],
  badges: [badge('AWS Certified AI Practitioner'), badge('Certified Trainer 2020-2021'), badge('Old Exam (Expired)')],
};

describe('resume view', () => {
  it('reads the identity, the roles of both tracks and the visible lists', () => {
    const resume = buildResumeView(source);
    expect(resume.role).toBe('Engineer at Swift');
    expect(resume.facts).toEqual(['Kuala Lumpur', 'Docker Captain']);
    expect(resume.summary).toBe('Builds cloud systems.');
    expect(resume.experience.map((role) => [role.period, role.role, role.place])).toEqual([
      ['2025 – Present', 'Engineer', 'Swift · Kuala Lumpur'],
      ['2022–2024', 'Lead', 'Lab'],
    ]);
    expect(resume.projects).toEqual([{ year: '2025', title: 'Octo', tagline: 'Video from a script.', path: '/work/octo-8' }]);
  });

  it('leaves out a certification that ended', () => {
    expect(buildResumeView(source).certifications).toEqual([
      { name: 'AWS Certified AI Practitioner', issuer: 'Issuer', url: 'https://www.credly.com/badges/abc' },
    ]);
  });

  it('keeps every journal paper and cuts only the articles', () => {
    const resume = buildResumeView(source);
    expect(resume.publications).toHaveLength(1 + RESUME_ARTICLES);
    expect(resume.publications[0].title).toBe('Paper');
    expect(resume.moreArticles).toBe(3);
  });

  it('gives nothing for a hidden section', () => {
    const { awards, projects, hero, ...content } = source.content;
    const resume = buildResumeView({ ...source, content });
    expect(resume.certifications).toEqual([]);
    expect(resume.awards).toEqual([]);
    expect(resume.projects).toEqual([]);
    expect(resume.facts).toEqual(['Kuala Lumpur']);
  });

  it('invents no role, credential or skill for an empty CMS', () => {
    const resume = buildResumeView({ settings: {}, content: {}, projects: [], badges: [] });
    expect(resume.name).toBe(PERSON.name);
    expect(resume.role).toBe('');
    expect(resume.facts).toEqual([]);
    expect([resume.experience, resume.education, resume.certifications, resume.skills]).toEqual([[], [], [], []]);
  });

  it('links the page to the person in the structured data', () => {
    const [page, crumbs] = resumeJsonLd('A Name')['@graph'] as any[];
    expect(page.url).toBe(RESUME_URL);
    expect(page.mainEntity).toEqual({ '@id': LD_IDS.person });
    expect(crumbs.itemListElement[1].item).toBe(RESUME_URL);
  });
});

describe('/resume', () => {
  it('draws the CMS content with one h1, a way back and the print button', async () => {
    data.settings = source.settings;
    data.content = source.content;
    const html = renderToStaticMarkup(await ResumePage());
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('Engineer at Swift');
    expect(html).toContain('Runs payments.');
    expect(html).toMatch(/<a[^>]*href="\/"[^>]*>.*?Full site<\/a>/);
    expect(html).toContain('Save as PDF');
    expect(html).toMatch(/<a[^>]*href="\/#publications"[^>]*>3 more articles on the full site<\/a>/);
    expect(html).toContain('application/ld+json');
  });

  it('draws no empty heading for a section that has no content', async () => {
    data.settings = {};
    data.content = {};
    const html = renderToStaticMarkup(await ResumePage());
    expect(html).not.toMatch(/<h2/);
  });

  it('says each credential one time, in the line under the name', async () => {
    data.settings = source.settings;
    data.content = { hero: source.content.hero };
    const html = renderToStaticMarkup(await ResumePage());
    expect(html.match(/Docker Captain/g)).toHaveLength(1);
  });

  it('has its own address for search engines', async () => {
    data.settings = source.settings;
    data.content = source.content;
    const meta = await generateMetadata();
    expect(meta.title).toBe('Resume');
    expect(meta.alternates?.canonical).toBe(RESUME_URL);
    expect(meta.description).toContain('Engineer at Swift');
    expect((await sitemap()).map((entry) => entry.url)).toContain(RESUME_URL);
  });
});

describe('navbar', () => {
  it('links to the resume page in the bar and in the phone menu source', () => {
    const html = renderToStaticMarkup(<Navigation settings={{}} />);
    expect(html).toMatch(/<a[^>]*href="\/resume"[^>]*>.*?Resume<\/a>/);
  });

  // The hint comes from script after load. A crawler and the first paint get the page without it.
  it('keeps the hint out of the server HTML', () => {
    const html = renderToStaticMarkup(<Navigation settings={{}} />);
    expect(html).toContain('role="status"');
    expect(html).not.toContain('Short on time?');
  });
});
