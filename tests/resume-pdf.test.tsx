import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import AtsResume from '@/app/resume/AtsResume';
import PrintButton from '@/app/resume/PrintButton';
import { sectionToMarkdown } from '@/lib/agent-content';
import { RESUME_TARGET_LIMITS } from '@/lib/content/about';
import { ATS_CERTIFICATION_LINES, tailorResume } from '@/lib/resume-tailor';
import { buildResumeView, resumeTargets } from '@/lib/resume-view';
import { SecurityValidator } from '@/lib/security/validation';

const badge = (name: string) => ({ title: `${name} was issued by Issuer to Someone.`, badge_id: 'abc' });
const architect = {
  label: 'Cloud Solution Architect',
  summary: 'I design systems on three clouds.',
  skills: ['Solution Architecture', 'azure'],
  certifications: ['Solutions Architect', 'PMP', 'Certified Kubernetes Administrator'],
};
const source = (about: object = {}) => ({
  settings: { identity: { job_title: 'Engineer', employer: 'Swift', locality: 'Kuala Lumpur' } },
  content: {
    hero: { credentials: [{ label: 'AWS Community Builder' }, { label: 'Docker Captain' }] },
    about: { resume_summary: 'At Swift, I run payments.', skills: ['Docker', 'Azure'], ...about },
    contact: { email: 'owner@example.test' },
    experience: {
      work_experience: [
        { role: 'Engineer', company: 'Swift', location: 'Kuala Lumpur', period: '2025 – Present', description: 'Runs payments.' },
        { role: 'Support Engineer', company: 'F5', period: '2024–2025' },
      ],
    },
    education: { items: [{ degree: 'MEng', institution: 'UniKL', specialization: 'Electronics', period: '2023 - 2025' }] },
    awards: { items: [{ title: 'Docker Captain', issuer: 'Docker', year: '2024' }] },
    publications: { journals: [{ title: 'Paper', publisher: 'IEEE', date: '2022' }] },
    projects: {},
  },
  projects: [{ id: 8, title: 'Octo', tagline: 'Video from a script.', year: '2025' }] as any,
  badges: [
    badge('Project Management Professional (PMP)'),
    badge('AWS Certified Cloud Practitioner'),
    badge('AWS Certified Solutions Architect – Professional'),
    badge('Old Exam (Expired)'),
  ],
});
const saved = (about: object) =>
  SecurityValidator.validateSectionContent('about', about) as any;
const names = (items: { name: string }[]) => items.map((item) => item.name);

describe('resume versions in the CMS', () => {
  it('keeps the role, the summary and the two lists of a version', () => {
    const result = saved({ resume_targets: [{ ...architect, label: '  Cloud Solution Architect ' }] });
    expect(result.sanitized.content.resume_targets).toEqual([architect]);
  });

  it('keeps an empty list, and drops a version with no role name', () => {
    expect(saved({ resume_targets: [] }).sanitized.content.resume_targets).toEqual([]);
    expect(saved({ resume_targets: [{ label: ' ', summary: 'Text.' }] }).sanitized.content.resume_targets).toEqual([]);
    expect(saved({ bio: 'Bio.' }).sanitized.content.resume_targets).toBeUndefined();
  });

  it('refuses a text that is too long, and too many versions', () => {
    const long = saved({ resume_targets: [{ label: 'x'.repeat(RESUME_TARGET_LIMITS.label + 1) }] });
    expect(JSON.stringify(long)).toContain('the role must have max');
    const many = saved({
      resume_targets: Array.from({ length: RESUME_TARGET_LIMITS.versions + 1 }, (_, i) => ({ label: `Role ${i}` })),
    });
    expect(JSON.stringify(many)).toContain('Resume versions: max');
  });

  it('refuses a skill or a certification over a limit, and does not drop it in silence', () => {
    const errors = (version: object) => JSON.stringify(saved({ resume_targets: [{ label: 'Architect', ...version }] }).errors);
    expect(errors({ skills: ['x'.repeat(RESUME_TARGET_LIMITS.skill + 1)] })).toContain('skills: \\"xxx');
    expect(errors({ certifications: ['x'.repeat(RESUME_TARGET_LIMITS.certification + 1)] })).toContain('certifications: \\"xxx');
    const many = Array.from({ length: RESUME_TARGET_LIMITS.skills + 1 }, (_, i) => `Skill ${i}`);
    expect(errors({ skills: many })).toContain(`skills: max ${RESUME_TARGET_LIMITS.skills}`);
    expect(errors({ skills: many.slice(1), certifications: ['PMP'] })).toBe('[]');
  });

  it('stays out of the text for AI agents: the versions say one thing several times', () => {
    const markdown = sectionToMarkdown({ bio: 'Builds cloud systems.', resume_targets: [architect] });
    expect(markdown).toContain('Builds cloud systems.');
    expect(markdown).not.toContain('I design systems on three clouds.');
  });

  it('gives each version its own id', () => {
    const targets = resumeTargets({ about: { resume_targets: [{ label: 'Manager, Support' }, { label: 'Manager Support' }, { label: '' }] } });
    expect(targets.map((target) => target.id)).toEqual(['manager-support', 'manager-support-2']);
  });
});

describe('a version of the resume', () => {
  const resume = buildResumeView(source({ resume_targets: [architect] }));

  it('is the general resume when no version is chosen', () => {
    const general = tailorResume(resume);
    expect(general.summary).toBe('At Swift, I run payments.');
    expect(general.skills).toEqual(['Docker', 'Azure']);
    expect(names(general.certifications.first)).toHaveLength(3);
    expect(general.certifications.rest).toEqual([]);
    expect(ATS_CERTIFICATION_LINES).toBeGreaterThan(3);
  });

  it('puts the skills of the version first, and names no skill two times', () => {
    expect(tailorResume(resume, resume.targets[0]).skills).toEqual(['Solution Architecture', 'azure', 'Docker']);
    const twice = { ...resume.targets[0], skills: ['Azure', 'azure'] };
    expect(tailorResume(resume, twice).skills).toEqual(['Azure', 'Docker']);
  });

  it('puts the certifications of the version first, in the order of the version', () => {
    const { certifications } = tailorResume(resume, resume.targets[0]);
    expect(names(certifications.first)).toEqual([
      'AWS Certified Solutions Architect – Professional',
      'Project Management Professional (PMP)',
    ]);
    expect(names(certifications.rest)).toEqual(['AWS Certified Cloud Practitioner']);
  });

  it('cannot add a certification that the owner does not hold', () => {
    const { certifications } = tailorResume(resume, resume.targets[0]);
    const all = names([...certifications.first, ...certifications.rest]).join(' ');
    expect(all).not.toContain('Kubernetes');
    expect(all).not.toContain('Old Exam');
    expect(certifications.first.length + certifications.rest.length).toBe(resume.certifications.length);
  });

  it('uses the resume summary when the version has none', () => {
    const target = { ...resume.targets[0], summary: '' };
    expect(tailorResume(resume, target).summary).toBe('At Swift, I run payments.');
  });
});

describe('the PDF of /resume', () => {
  const resume = buildResumeView(source({ resume_targets: [architect] }));
  const html = (target?: (typeof resume.targets)[number]) =>
    renderToStaticMarkup(<AtsResume resume={resume} target={target} siteUrl="https://www.example.test" />);

  it('has the standard headings, in the order that a parser expects', () => {
    const headings = [...html().matchAll(/<h2>([^<]+)<\/h2>/g)].map((match) => match[1]);
    expect(headings).toEqual(['Summary', 'Skills', 'Experience', 'Education', 'Certifications', 'Projects', 'Publications', 'Awards']);
  });

  it('is plain text in one column: no table, picture or icon', () => {
    expect(html()).not.toMatch(/<(table|img|svg|picture|canvas)\b/);
    expect(html()).not.toContain('·');
  });

  it('writes the contact addresses out, and the dates with a plain hyphen', () => {
    const page = html();
    expect(page).toContain('<a href="mailto:owner@example.test">owner@example.test</a>');
    expect(page).toContain('example.test/work/octo-8');
    expect(page).toContain('Swift, Kuala Lumpur | 2025 - Present');
    expect(page).toContain('F5 | 2024 - 2025');
    expect(page).toContain('UniKL, Electronics | 2023 - 2025');
  });

  it('keeps a hyphen inside one date', () => {
    const dated = source();
    dated.content.experience.work_experience[0].period = '2024-01 - 2025-02';
    dated.content.experience.work_experience[1].period = 'Jan 2024-Mar 2025';
    const page = renderToStaticMarkup(<AtsResume resume={buildResumeView(dated)} siteUrl="https://www.example.test" />);
    expect(page).toContain('| 2024-01 - 2025-02<');
    expect(page).toContain('| Jan 2024 - Mar 2025<');
  });

  it('names the hero credentials, and the issuer of each certification', () => {
    const page = html(resume.targets[0]);
    expect(page).toContain('AWS Community Builder | Docker Captain');
    expect(page).toContain('Other certifications: AWS Certified Cloud Practitioner - Issuer');
  });

  it('changes the summary and the order with the version, and keeps each fact', () => {
    const general = html();
    const version = html(resume.targets[0]);
    expect(version).toContain('I design systems on three clouds.');
    expect(version).not.toContain('At Swift, I run payments.');
    expect(version).toContain('Solution Architecture, azure, Docker');
    expect(version.indexOf('Solutions Architect – Professional')).toBeLessThan(version.indexOf('Project Management Professional'));
    for (const fact of ['Runs payments.', 'Support Engineer', 'MEng', 'Docker Captain', 'AWS Certified Cloud Practitioner']) {
      expect(general).toContain(fact);
      expect(version).toContain(fact);
    }
  });

  it('shows on paper only', () => {
    const css = readFileSync('app/globals.css', 'utf8');
    expect(css).toMatch(/\n\.ats-resume \{\s+display: none;/);
    expect(css).toContain('html[data-ats-print] body > :not(.ats-resume)');
  });
});

describe('the "Save as PDF" button', () => {
  const button = (versions: { id: string; label: string }[]) =>
    renderToStaticMarkup(<PrintButton name="Owner" versions={versions} siteUrl="https://www.example.test" />);

  it('asks for an email address, with and without versions', () => {
    for (const html of [button([]), button([{ id: 'a', label: 'Architect' }])]) {
      expect(html).toMatch(/<input[^>]*type="email"[^>]*required=""/);
      expect(html).toContain('I do not share it.');
    }
    expect(button([])).not.toContain('type="radio"');
  });

  it('asks which role the resume is for when the CMS has versions', () => {
    const html = button([{ id: 'a', label: 'Cloud Solution Architect' }, { id: 'b', label: 'Manager, Support' }]);
    expect(html).toContain('Which role is this resume for?');
    expect([...html.matchAll(/type="radio"/g)]).toHaveLength(3);
    for (const label of ['General', 'Cloud Solution Architect', 'Manager, Support']) expect(html).toContain(label);
  });
});
