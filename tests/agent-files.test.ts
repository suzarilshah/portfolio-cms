import { describe, expect, it } from 'vitest';
import { siteSummary } from '@/lib/summary';
import { activeCertifications, parseBadge } from '@/lib/badges';
import { buildFaq, faqToMarkdown } from '@/lib/faq';
import { buildFeed } from '@/lib/feed';
import { buildResume, yearRange } from '@/lib/resume';
import { entityProfiles, mergeProfiles, PERSON } from '@/lib/site';
import { normalizeProject } from '@/lib/projects';
import { PUBLIC_PATHS } from '@/lib/publish';
import { canOptimise } from '@/lib/images';

const badges = [
  { title: 'AWS Certified AI Practitioner was issued by Amazon Web Services to SOMEONE.' },
  { title: 'Azure Administrator (Expired) was issued by Microsoft to SOMEONE.' },
];

const content = {
  hero: { credentials: [{ label: 'Docker Captain', issuer: 'Docker Inc.' }] },
  awards: {},
  experience: {
    jobs: [
      { role: 'Engineer', company: 'Swift', period: '2025 – Present' },
      { role: 'Intern', company: 'Old Co', period: '2019 - 2020' },
    ],
  },
};
const source = { settings: {}, content, projects: [], badges };

describe('badges', () => {
  it('splits the Credly sentence and drops the recipient', () => {
    expect(parseBadge(badges[0].title)).toEqual({
      name: 'AWS Certified AI Practitioner',
      issuer: 'Amazon Web Services',
    });
  });

  it('never counts an expired certification as held', () => {
    expect(activeCertifications(badges).map((b) => b.name)).toEqual(['AWS Certified AI Practitioner']);
  });
});

describe('badge terms', () => {
  it('drops a yearly award once its last year is over', () => {
    const titles = [{ title: 'Certified Trainer 2023-2024' }, { title: 'MVP 2026-2027' }, { title: 'Word Expert (Office 2019)' }];
    expect(activeCertifications(titles, 2026).map((b) => b.name)).toEqual(['MVP 2026-2027', 'Word Expert (Office 2019)']);
  });
});

describe('FAQ', () => {
  const faq = buildFaq(source);
  const answerTo = (part: string) => faq.find((item) => item.question.includes(part))?.answer;

  it('names only current roles', () => {
    expect(answerTo('work?')).toContain('Engineer at Swift');
    expect(answerTo('work?')).not.toContain('Old Co');
  });

  it('leaves out a question it has no data for', () => {
    expect(answerTo('study')).toBeUndefined();
    expect(answerTo('built')).toBeUndefined();
    expect(answerTo('contact')).toBeUndefined();
  });

  it('says nothing about a hidden section', () => {
    const { awards: _hidden, ...rest } = content;
    const items = buildFaq({ ...source, content: rest });
    expect(items.some((item) => item.question.includes('certifications'))).toBe(false);
  });

  it('writes absolute links in markdown', () => {
    expect(faqToMarkdown(faq, 'https://site.example')).toContain('(https://site.example/#experience)');
  });
});

describe('resume.json', () => {
  it('reads years out of free-form periods', () => {
    expect(yearRange('2025 – Present')).toEqual({ startDate: '2025' });
    expect(yearRange('June 2022 - May 2023')).toEqual({ startDate: '2022', endDate: '2023' });
    expect(yearRange('')).toEqual({});
  });

  it('lists every role and only active certificates', () => {
    const resume = buildResume({ ...source, profiles: [...PERSON.sameAs] });
    expect(resume.work).toHaveLength(2);
    expect(resume.certificates.map((c) => c.name)).toEqual(['AWS Certified AI Practitioner']);
  });
});

describe('RSS feed', () => {
  it('escapes post text and skips an unreadable date', () => {
    const xml = buildFeed(
      [{ title: 'A & B <script>', link: 'https://b.example/?a=1&b=2', pubDate: 'nope', description: '', categories: [] }],
      { url: 'https://site.example', title: 'T', description: 'D' }
    );
    expect(xml).toContain('A &amp; B &lt;script&gt;');
    expect(xml).toContain('?a=1&amp;b=2');
    expect(xml).not.toContain('Invalid Date');
  });
});

describe('profiles', () => {
  it('treats www, trailing slash and twitter/x as the same profile', () => {
    const merged = mergeProfiles(['https://linkedin.com/in/suzarilshah/', 'https://x.com/suzarilshah', 'javascript:alert(1)']);
    expect(merged.filter((url) => url.includes('linkedin.com'))).toHaveLength(1);
    expect(merged.filter((url) => /twitter\.com|\/\/x\.com/.test(url))).toHaveLength(1);
    expect(merged.some((url) => url.startsWith('javascript:'))).toBe(false);
  });
});

describe('project rows', () => {
  it('accepts JSON columns as arrays or strings, and drops junk', () => {
    const row = normalizeProject({ impact: '[{"metric":"Speed","value":"3x"},{"metric":"x"}]', technologies: [' Go ', 4, ''] });
    expect(row.impact).toEqual([{ metric: 'Speed', value: '3x' }]);
    expect(row.technologies).toEqual(['Go']);
  });
});

describe('publishing', () => {
  it('clears every cached page an agent or visitor reads', () => {
    for (const path of ['/', '/faq', '/resume', '/resume.md', '/llms.txt', '/llms-full.txt', '/resume.json', '/sitemap.xml']) {
      expect(PUBLIC_PATHS).toContain(path);
    }
  });
});

describe('CMS images', () => {
  it('optimises known hosts only, since next/image throws on others', () => {
    expect(canOptimise('https://abc.public.blob.vercel-storage.com/a.png')).toBe(true);
    expect(canOptimise('https://images.credly.com/a.png')).toBe(true);
    expect(canOptimise('https://images.credly.com.evil.example/a.png')).toBe(false);
    expect(canOptimise('/local.png')).toBe(false);
  });
});

describe('siteSummary', () => {
  const settings = { identity: { name: 'Ada Example', job_title: 'Engineer', employer: 'Acme Bank', locality: 'Ipoh' } };

  it('is the saved text when there is one', () => {
    expect(siteSummary({ ...settings, seo_description: ' Saved <b>text</b> ' }, {})).toBe('Saved text');
  });

  it('comes from the saved job, credentials and skills', () => {
    const content = { hero: { credentials: [{ label: 'Docker Captain' }, {}] }, about: { skills: ['Azure', 'Go'] } };
    expect(siteSummary(settings, content)).toBe('Ada Example, Engineer at Acme Bank, Ipoh. Docker Captain. Azure, Go.');
    expect(siteSummary({}, {})).toMatch(/^[^.]+\.$/);
  });

  it('stays short enough for a search result', () => {
    const content = { hero: { credentials: [{ label: 'x'.repeat(90) }] }, about: { skills: ['y'.repeat(90)] } };
    expect(siteSummary(settings, content).length).toBeLessThanOrEqual(201);
  });
});

describe('name and profile data for search engines', () => {
  it('lists every spelling of the name that people search', () => {
    for (const name of ['Suzaril Shah', 'Suzarilshah', 'Muhammad Suzarilshah bin Zakaria', 'Muhammad Suzaril Shah bin Zakaria']) {
      expect(PERSON.alternateNames).toContain(name);
    }
  });

  it('joins the search-only profiles to the shown ones, with no copy', () => {
    const all = entityProfiles(['https://youtube.com/@suzarilshah/']);
    expect(all.filter((url) => url.includes('youtube.com'))).toHaveLength(1);
    expect(all).toEqual(expect.arrayContaining(['https://www.docker.com/contributors/suzarilshah/', 'https://github.com/suzarilshah']));
  });

  it('keeps the search-only profiles off the resume list', () => {
    expect(mergeProfiles([])).toEqual([...PERSON.sameAs]);
  });
});
