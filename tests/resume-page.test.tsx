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
import { RESUME_SUMMARY_MAX } from '@/lib/content/about';
import { buildResume } from '@/lib/resume';
import { RESUME_ARTICLES, RESUME_URL, buildResumeView, resumeJsonLd } from '@/lib/resume-view';
import { SecurityValidator } from '@/lib/security/validation';
import { LD_IDS, PERSON, SITE_URL } from '@/lib/site';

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
    expect(resume.projects).toEqual([{ year: '2025', title: 'Octo', tagline: 'Video from a script.', technologies: [], path: '/work/octo-8' }]);
  });

  it('leaves out a certification that ended', () => {
    expect(buildResumeView(source).certifications).toEqual([
      { name: 'AWS Certified AI Practitioner', issuer: 'Issuer', url: 'https://www.credly.com/badges/abc' },
    ]);
  });

  it('keeps every journal paper and folds only the articles', () => {
    const resume = buildResumeView(source);
    expect(resume.publications).toHaveLength(1 + RESUME_ARTICLES + 3);
    expect(resume.publications.filter((item) => !item.more)).toHaveLength(1 + RESUME_ARTICLES);
    expect(resume.publications[0]).toMatchObject({ title: 'Paper', more: false });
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

  // The About editor has a "Resume summary" field. It must change the page.
  describe('summary', () => {
    const saved = (about: object) =>
      (SecurityValidator.validateSectionContent('about', about) as any).sanitized.content;
    const withAbout = (about: object) => ({ ...source, content: { ...source.content, about } });
    const summary = (about: object) => buildResumeView(withAbout(about)).summary;

    it('is the saved resume summary, in place of the biography', () => {
      const about = saved({ bio: 'A long personal text.', resume_summary: '  At Swift, I run payments.  ' });
      expect(about.resume_summary).toBe('At Swift, I run payments.');
      expect(summary(about)).toBe('At Swift, I run payments.');
    });

    it('is the biography when no resume summary was ever saved', () => {
      expect(summary(saved({ bio: 'A long personal text.' }))).toBe('A long personal text.');
    });

    it('is empty after the owner empties it', () => {
      const about = saved({ bio: 'A long personal text.', resume_summary: '' });
      expect(about.resume_summary).toBe('');
      expect(summary(about)).toBe('');
    });

    it('is the same text in /resume.json', () => {
      const json = (about: object) =>
        buildResume({ ...withAbout(about), projects: [], profiles: [] } as any).basics.summary;
      expect(json({ bio: 'Bio.', resume_summary: 'Short.' })).toBe('Short.');
      expect(json({ bio: 'Bio.' })).toBe('Bio.');
      expect(json({ bio: 'Bio.', resume_summary: '' })).toBeUndefined();
    });

    it('refuses a text that is too long, and does not cut it', () => {
      const result = SecurityValidator.validateSectionContent('about', {
        resume_summary: 'x'.repeat(RESUME_SUMMARY_MAX + 1),
      }) as any;
      expect(JSON.stringify(result)).toContain('Resume summary must have max');
      expect(result.sanitized?.content?.resume_summary).toBeUndefined();
    });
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
    const html = renderToStaticMarkup(await ResumePage()).replace(/<dialog.*?<\/dialog>/s, '');
    expect(html).not.toMatch(/<h2/);
  });

  it('says each credential one time, in the line under the name', async () => {
    data.settings = source.settings;
    data.content = { hero: source.content.hero };
    const html = renderToStaticMarkup(await ResumePage());
    expect(html.match(/Docker Captain/g)).toHaveLength(1);
  });

  it('shows the resume summary and not the biography', async () => {
    data.settings = source.settings;
    data.content = { about: { bio: 'A long personal text.', resume_summary: 'At Swift, I run payments.' } };
    const html = renderToStaticMarkup(await ResumePage());
    expect(html).toContain('At Swift, I run payments.');
    expect(html).not.toContain('A long personal text.');
  });

  describe('role filter', () => {
    const page = async () => renderToStaticMarkup(await ResumePage()).replace(/<dialog.*?<\/dialog>/s, '');

    it('offers each role, and keeps every item in the HTML', async () => {
      data.settings = source.settings;
      data.content = {
        ...source.content,
        about: { ...source.content.about, resume_targets: [{ label: 'Trainer', summary: 'Trains.', experience: [{ company: 'Lab', bullets: ['Taught.'] }] }] },
      };
      const html = await page();
      expect(html).toMatch(/<select[^>]*>.*Any role.*<option value="trainer">Trainer<\/option>/s);
      for (const item of ['Runs payments.', 'Lead', 'Article 8', 'Docker, Azure']) expect(html).toContain(item);
      expect(html).not.toContain('Taught.');
      expect(html).not.toContain('Trains.');
      // Only the articles that the general page folds are hidden before a choice.
      expect(html.match(/<(li|div) hidden=""/g)).toHaveLength(3);
    });

    it('is not there without versions', async () => {
      data.content = source.content;
      expect(await page()).not.toContain('<select');
    });
  });

  it('has its own address for search engines', async () => {
    data.settings = source.settings;
    data.content = source.content;
    const meta = await generateMetadata();
    // The name is first: a search for the name must find it at the start.
    expect(meta.title).toEqual({ absolute: `${PERSON.name} | Resume and CV` });
    expect(String((meta.title as { absolute: string }).absolute).length).toBeLessThanOrEqual(70);
    expect(meta.alternates?.canonical).toBe(RESUME_URL);
    expect(meta.alternates?.types).toMatchObject({ 'text/markdown': `${SITE_URL}/resume.md` });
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
