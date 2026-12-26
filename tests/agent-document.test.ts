import { describe, expect, it, vi } from 'vitest';

const data = vi.hoisted(() => ({
  settings: { identity: { name: 'New Name' } },
  content: {
    contact: { email: 'new@site.example' },
    awards: { title: 'Awards' },
    experience: { work_experience: [], project_management: [{ role: 'PM', company: 'Acme', period: '2025 - Present' }] },
  },
  badges: [
    { title: 'Kubernetes Admin was issued by CNCF to SOMEONE.' },
    { title: 'Azure Admin (Expired) was issued by Microsoft to SOMEONE.' },
    { title: 'Certified Trainer 2019-2020 was issued by Microsoft to SOMEONE.' },
  ],
}));
vi.mock('@/lib/site-data', () => ({
  getSettings: async () => data.settings,
  getVisibleContent: async () => data.content,
  getProjects: async () => [],
  getBadges: async () => data.badges,
  getLastModified: async () => undefined,
}));

import { buildFaqDocument, buildFullDocument, buildIndexDocument } from '@/lib/agent-document';
import { buildFaq } from '@/lib/faq';
import { buildResume } from '@/lib/resume';
import { mergeProfiles } from '@/lib/site';

describe('agent documents', () => {
  it('list current badges only', async () => {
    const full = await buildFullDocument();
    expect(full).toContain('Kubernetes Admin');
    expect(full).not.toMatch(/Azure Admin|Certified Trainer/);
  });

  it('use the name and the contact address from the CMS', async () => {
    expect(await buildFullDocument()).toMatch(/^# New Name\n/);
    expect(await buildFaqDocument()).toMatch(/^# Questions and answers: New Name\n/);
    expect(await buildIndexDocument()).toContain('- Email: new@site.example');
  });
});

describe('roles and links', () => {
  const source = { ...data, projects: [] };

  it('count project management roles', () => {
    expect(buildFaq(source).find((item) => item.question.includes('work?'))?.answer).toContain('PM at Acme');
    const resume = buildResume({ ...source, profiles: [] });
    expect(resume.work.map((role) => role.position)).toEqual(['PM']);
    expect(resume.basics.email).toBe('new@site.example');
  });

  it('do not point at a hidden awards section', () => {
    const items = buildFaq({ ...source, content: { hero: { credentials: [{ label: 'MVP' }] } } });
    expect(items.some((item) => item.link?.href === '/#awards')).toBe(false);
  });

  it('skip a saved profile that is not a valid address', () => {
    expect(mergeProfiles(['https://[bad'])).not.toContain('https://[bad');
  });
});
