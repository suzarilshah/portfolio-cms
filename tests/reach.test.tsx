import { readFileSync } from 'node:fs';
import { NextRequest } from 'next/server';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/site-data', () => ({
  getSettings: async () => ({}),
  getVisibleContent: async () => ({ projects: {} }),
  getProjects: async () => [{ id: 7, title: 'Portal', updated_at: '2026-01-01' }],
  getBadges: async () => [],
  getLastModified: async () => new Date('2026-12-29T00:00:00Z'),
}));

import AtsResume from '@/app/resume/AtsResume';
import sitemap from '@/app/sitemap';
import { StructuredData } from '@/components/StructuredData';
import { resumeToMarkdown } from '@/lib/agent-document';
import { pdfFileName } from '@/lib/resume-request';
import { tailorResume } from '@/lib/resume-tailor';
import { RESUME_URL, buildResumeView, resumeJsonLd } from '@/lib/resume-view';
import { pickIndexNowKey } from '@/lib/seo/indexnow';
import { SITE_ID_FIELDS, siteId, validSiteId } from '@/lib/seo/site-ids';
import { LD_IDS } from '@/lib/site';
import { middleware } from '@/middleware';

const version = {
  label: 'Cloud Solution Architect',
  headline: 'Architect of three clouds',
  summary: 'I design systems that only this version describes.',
  skills: ['Solution Architecture'],
};
const resume = buildResumeView({
  settings: { identity: { job_title: 'Engineer', employer: 'Swift', locality: 'Kuala Lumpur, Malaysia' } },
  content: {
    hero: { credentials: [{ label: 'Docker Captain' }] },
    about: { resume_summary: 'At Swift, I run payments.', skills: ['Docker', 'Azure'], resume_targets: [version] },
    contact: { email: 'owner@example.test' },
    experience: {
      work_experience: [
        { role: 'Engineer', company: 'Swift', location: 'Kuala Lumpur', period: 'May 2025 – Present', description: 'Runs payments.' },
      ],
    },
    education: { items: [{ degree: 'MEng', institution: 'UniKL', period: '2023 - 2025' }] },
    awards: { items: [{ title: 'Silver Medal', issuer: 'ITEX', year: '2021' }] },
    publications: { articles: Array.from({ length: 7 }, (_, i) => ({ title: `Article ${i + 1}`, date: '2025', link: `https://blog.example/${i + 1}` })) },
    projects: {},
  },
  projects: [{ id: 7, title: 'Portal', tagline: 'A portal.', year: '2024', technologies: ['Go'] }] as never,
  badges: [{ title: 'Solutions Architect was issued by AWS to Someone.', badge_id: 'abc' }],
});

describe('analytics IDs and ownership codes', () => {
  it('accepts the documented shapes and trims the value', () => {
    expect(siteId('ga_measurement_id', ' G-ABC123DEF4 ')).toBe('G-ABC123DEF4');
    expect(siteId('clarity_project_id', 'abc123def4')).toBe('abc123def4');
    expect(siteId('bing_verification', 'A1B2C3D4E5F60718293A4B5C6D7E8F90')).toBe('A1B2C3D4E5F60718293A4B5C6D7E8F90');
  });

  it('keeps "empty" apart from "wrong"', () => {
    for (const field of SITE_ID_FIELDS) {
      expect(siteId(field, '')).toBe('');
      expect(siteId(field, undefined)).toBe('');
      expect(siteId(field, '"><script>alert(1)</script>')).toBeNull();
      expect(validSiteId(field, '"><script>alert(1)</script>')).toBe('');
    }
  });

  it('takes the IndexNow key from Settings first, then from the environment', () => {
    expect(pickIndexNowKey('saved-key-12345', 'env-key-123456')).toBe('saved-key-12345');
    expect(pickIndexNowKey('', 'env-key-123456')).toBe('env-key-123456');
    expect(pickIndexNowKey('bad key!', 'env-key-123456')).toBe('env-key-123456');
    expect(pickIndexNowKey(undefined, undefined)).toBeNull();
  });
});

describe('/resume for search engines and agents', () => {
  it('gives markdown to a client that asks for it', () => {
    const response = middleware(new NextRequest('https://www.example.test/resume', { headers: { accept: 'text/markdown' } }));
    expect(response.headers.get('x-middleware-rewrite')).toBe('https://www.example.test/resume.md');
    const html = middleware(new NextRequest('https://www.example.test/resume', { headers: { accept: 'text/html' } }));
    expect(html.headers.get('x-middleware-rewrite')).toBeNull();
  });

  it('writes the resume as markdown, in the order of the page', () => {
    const markdown = resumeToMarkdown(resume, new Date('2026-12-29T00:00:00Z'));
    const headings = [...markdown.matchAll(/^## (.+)$/gm)].map((match) => match[1]);
    expect(headings).toEqual(['Summary', 'Experience', 'Projects', 'Education', 'Publications', 'Skills', 'Awards', 'Certifications']);
    expect(markdown).toContain('### Engineer, Swift');
    expect(markdown).toContain('May 2025 – Present · Kuala Lumpur');
    expect(markdown).toContain('- Email: owner@example.test');
    expect(markdown).toContain('- Last updated: 2026-12-29');
    expect(markdown).toContain('[Solutions Architect](https://www.credly.com/badges/abc), AWS');
    expect(markdown).toContain(`Source: ${RESUME_URL}`);
    // The page folds the articles after the first five. So does this file.
    expect(markdown).toContain('Article 5');
    expect(markdown).not.toContain('Article 6');
    expect(markdown).toContain('- 2 more on');
  });

  // The PDF of a version needs an email address. Its words must not be in a public file.
  it('holds no word of a role version', () => {
    expect(resume.targets).toHaveLength(1);
    expect(resumeToMarkdown(resume)).not.toMatch(/three clouds|only this version|Solution Architecture/);
  });

  it('links the person to the resume page in the structured data', () => {
    const page = resumeJsonLd(resume.name)['@graph'][0];
    expect(page['@id']).toBe(LD_IDS.resumePage);
    expect(page.name).toBe(`${resume.name} | Resume and CV`);
    const html = renderToStaticMarkup(<StructuredData />);
    expect(html).toContain(`"subjectOf":{"@id":"${LD_IDS.resumePage}"}`);
  });

  it('lists the resume second in the sitemap, above the project pages', async () => {
    const entries = await sitemap();
    expect(entries[1]).toMatchObject({ url: RESUME_URL, priority: 0.9 });
    expect(entries.filter((entry) => entry.url === RESUME_URL)).toHaveLength(1);
  });
});

describe('the PDF for application forms', () => {
  it('names the file with letters, digits and hyphens only', () => {
    expect(pdfFileName('Muhammad Suzaril Shah', 'Lead Support Engineer / Team Lead')).toBe(
      'Muhammad-Suzaril-Shah-Resume-Lead-Support-Engineer-Team-Lead'
    );
    expect(pdfFileName('Zoë Müller & Co.', '')).toBe('Zoe-Muller-Co-Resume');
    expect(pdfFileName('A', 'Manager, Support')).toMatch(/^[A-Za-z0-9-]+$/);
  });

  it('puts the place, the email address and the links on three lines', () => {
    const html = renderToStaticMarkup(<AtsResume resume={tailorResume(resume)} siteUrl="https://www.example.test" />);
    const lines = [...html.matchAll(/<p class="ats-contact">(.*?)<\/p>/g)].map((match) => match[1].replace(/<[^>]+>/g, ''));
    expect(lines[0]).toBe('Kuala Lumpur, Malaysia');
    expect(lines[1]).toBe('Email: owner@example.test');
    expect(lines[2]).toMatch(/^example\.test( \| [^|]+)*$/);
    expect(lines).toHaveLength(3);
  });
});

// These three load with every page. The library is 39 KB that the first paint does not need.
describe('scripts that load with every page', () => {
  it.each(['app/error.tsx', 'app/not-found.tsx', 'app/components/OfflineIndicator.tsx', 'app/components/OfflineNotice.tsx'])(
    '%s does not import Framer Motion',
    (file) => {
      expect(readFileSync(file, 'utf8')).not.toMatch(/from 'framer-motion'/);
    }
  );
});
