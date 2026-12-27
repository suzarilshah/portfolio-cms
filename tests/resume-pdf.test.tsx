import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import AtsResume from '@/app/resume/AtsResume';
import PrintButton from '@/app/resume/PrintButton';
import { sectionToMarkdown } from '@/lib/agent-content';
import { RESUME_TARGET_LIMITS } from '@/lib/content/about';
import { ATS_CERTIFICATION_LINES, roleFilter, tailorResume } from '@/lib/resume-tailor';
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
    awards: { items: [{ title: 'Docker Captain', issuer: 'Docker', year: '2024' }, { title: 'Silver Medal', year: '2021' }] },
    publications: {
      journals: [{ title: 'Paper', publisher: 'IEEE', date: '2022' }],
      articles: Array.from({ length: 7 }, (_, i) => ({ title: `Article ${i + 1}`, date: '2025' })),
    },
    community: {
      communityEvents: [{ title: 'Global AI', topic: 'Build a chat app.', venue: 'Kuala Lumpur', date: 'April 2025' }],
      pastEvents: [{ title: 'Azure Fundamentals', date: 'March 2022' }],
    },
    projects: {},
  },
  projects: [{ id: 8, title: 'Octo', tagline: 'Video from a script.', year: '2025', technologies: ['React', 'n8n'] }] as any,
  badges: [
    badge('Project Management Professional (PMP)'),
    badge('AWS Certified Cloud Practitioner'),
    badge('AWS Certified Solutions Architect – Professional'),
    badge('Old Exam (Expired)'),
  ],
});
/** The architect, with every choice a version can make. */
const tailored = {
  ...architect,
  headline: 'Cloud Architecture | AWS and Azure',
  experience: [
    { company: 'Swift', bullets: ['Runs the platform on three clouds.', 'Resolves escalations.'] },
    { company: 'NASA', bullets: ['Landed on the moon.'] },
  ],
  projects: [],
  talks: ['azure fund'],
  publications: ['Article 7', 'A paper that does not exist'],
  awards: ['captain', 'Nobel'],
  links: ['linkedin.com'],
};
const saved = (about: object) =>
  SecurityValidator.validateSectionContent('about', about) as any;
const names = (items: { name: string }[]) => items.map((item) => item.name);

describe('resume versions in the CMS', () => {
  it('keeps the role, the summary and the two lists of a version', () => {
    const result = saved({ resume_targets: [{ ...architect, label: '  Cloud Solution Architect ' }] });
    expect(result.sanitized.content.resume_targets).toEqual([architect]);
  });

  it('keeps the headline, the experience and the choices of a version', () => {
    const bullets = ['Runs the platform on three clouds.', ' ', 'Resolves escalations.', ''];
    const sent = { ...tailored, experience: [{ company: ' Swift ', bullets }, { company: ' ', bullets: ['Lost.'] }] };
    expect(saved({ resume_targets: [sent] }).sanitized.content.resume_targets).toEqual([
      { ...tailored, experience: [tailored.experience[0]] },
    ]);
  });

  it('keeps "not set" and "empty" apart: the first shows a section, the second leaves it out', () => {
    const [unset] = saved({ resume_targets: [architect] }).sanitized.content.resume_targets;
    expect(unset).not.toHaveProperty('projects');
    expect(unset).not.toHaveProperty('experience');
    const [empty] = saved({ resume_targets: [{ ...architect, projects: [] }] }).sanitized.content.resume_targets;
    expect(empty.projects).toEqual([]);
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
    const job = (bullets: string[]) => ({ experience: [{ company: 'Swift', bullets }] });
    expect(errors(job(['x'.repeat(RESUME_TARGET_LIMITS.bullet + 1)]))).toContain('Swift: \\"xxx');
    expect(errors(job(Array(RESUME_TARGET_LIMITS.bullets + 1).fill('Point.')))).toContain('Swift: max');
    expect(errors({ headline: 'x'.repeat(RESUME_TARGET_LIMITS.headline + 1) })).toContain('the headline must have max');
    expect(errors({ talks: ['x'.repeat(RESUME_TARGET_LIMITS.pick + 1)] })).toContain('talks: \\"xxx');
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

  it('shows only the skills of the version, and names no skill two times', () => {
    expect(tailorResume(resume, resume.targets[0]).skills).toEqual(['Solution Architecture', 'azure']);
    expect(tailorResume(resume, { ...resume.targets[0], skills: ['Azure', 'azure'] }).skills).toEqual(['Azure']);
    expect(tailorResume(resume, { ...resume.targets[0], skills: [] }).skills).toEqual(['Docker', 'Azure']);
  });

  it('shows only the certifications of the version, in the order of the version', () => {
    const { certifications } = tailorResume(resume, resume.targets[0]);
    expect(names(certifications.first)).toEqual([
      'AWS Certified Solutions Architect – Professional',
      'Project Management Professional (PMP)',
    ]);
    expect(certifications.rest).toEqual([]);
  });

  it('cannot add a certification that the owner does not hold', () => {
    const { certifications } = tailorResume(resume, resume.targets[0]);
    const all = names([...certifications.first, ...certifications.rest]).join(' ');
    expect(all).not.toContain('Kubernetes');
    expect(all).not.toContain('Old Exam');
  });

  it('words the held jobs for the role, and takes the title and the dates from the site', () => {
    const { headline, experience } = tailorResume(resume, resumeTargets(source({ resume_targets: [tailored] }).content)[0]);
    expect(headline).toBe('Cloud Architecture | AWS and Azure');
    expect(experience).toHaveLength(1);
    expect(experience[0]).toMatchObject({ role: 'Engineer', company: 'Swift', period: '2025 – Present', bullets: tailored.experience[0].bullets });
  });

  it('cannot add a job, talk, publication, project or award that the site does not hold', () => {
    const pdf = tailorResume(resume, resumeTargets(source({ resume_targets: [tailored] }).content)[0]);
    expect(pdf.awards.map((item) => item.title)).toEqual(['Docker Captain']);
    expect(pdf.publications.map((item) => item.title)).toEqual(['Article 7']);
    expect(pdf.talks.map((item) => item.title)).toEqual(['Azure Fundamentals']);
    expect(pdf.projects).toEqual([]);
    expect(pdf.profiles.every((item) => item.url.includes('linkedin.com'))).toBe(true);
    expect(JSON.stringify(pdf)).not.toMatch(/NASA|moon|Nobel|does not exist/);
  });

  it('shows what the general resume shows where the version chooses nothing', () => {
    const general = tailorResume(resume);
    const { experience, projects, talks, publications, awards, profiles, headline } = tailorResume(resume, resume.targets[0]);
    expect({ experience, projects, talks, publications, awards, profiles, headline }).toEqual({
      experience: general.experience, projects: general.projects, talks: [], publications: general.publications,
      awards: general.awards, profiles: general.profiles, headline: 'Engineer at Swift',
    });
    expect(general.publications).toHaveLength(6);
  });

  it('is never an empty resume after a company gets a new name', () => {
    const lost = { ...resume.targets[0], experience: [{ company: 'Old name', bullets: ['Text.'] }] };
    expect(tailorResume(resume, lost).experience.map((job) => job.company)).toEqual(['Swift', 'F5']);
  });

  it('keeps both jobs at one company', () => {
    const data = source();
    data.content.experience.work_experience.push({ role: 'Junior', company: 'Swift', location: '', period: '2020-2021', description: 'Learned.' });
    const pdf = tailorResume(buildResumeView(data), { ...resume.targets[0], experience: [{ company: 'swift', bullets: ['Text.'] }] });
    expect(pdf.experience.map((job) => [job.role, job.bullets])).toEqual([['Engineer', ['Text.']], ['Junior', []]]);
  });

  it('uses the resume summary when the version has none', () => {
    const target = { ...resume.targets[0], summary: '' };
    expect(tailorResume(resume, target).summary).toBe('At Swift, I run payments.');
  });
});

describe('the role filter of /resume', () => {
  const plain = { ...architect, label: 'Plain', skills: ['Leadership'], certifications: [] };
  const resume = buildResumeView(source({ resume_targets: [tailored, plain] }));
  const roles = roleFilter(resume);
  const A = 'cloud-solution-architect';

  it('says which roles each item is for, with the same choice as the PDF', () => {
    expect(roles.experience).toEqual([[A, 'plain'], ['plain']]);
    expect(roles.projects).toEqual([['plain']]);
    expect(roles.awards).toEqual([[A, 'plain'], ['plain']]);
    expect(roles.publications[0]).toEqual(['plain']);
    expect(roles.publications[7]).toEqual([A]);
  });

  it('keeps the skills when the version shares none with the page', () => {
    expect(roles.skills).toEqual([['plain'], [A, 'plain']]);
  });

  it('holds no word of a version', () => {
    expect(JSON.stringify(roles)).not.toMatch(/three clouds|Architecture|Leadership/);
  });
});

describe('the PDF of /resume', () => {
  const resume = buildResumeView(source({ resume_targets: [architect, { ...tailored, label: 'Tailored' }] }));
  const html = (target?: (typeof resume.targets)[number]) =>
    renderToStaticMarkup(<AtsResume resume={tailorResume(resume, target)} siteUrl="https://www.example.test" />);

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
    const page = renderToStaticMarkup(<AtsResume resume={tailorResume(buildResumeView(dated))} siteUrl="https://www.example.test" />);
    expect(page).toContain('| 2024-01 - 2025-02<');
    expect(page).toContain('| Jan 2024 - Mar 2025<');
  });

  it('names the hero credentials, and the issuer of each certification', () => {
    const page = html(resume.targets[0]);
    expect(page).toContain('AWS Community Builder | Docker Captain');
    expect(page).toContain('Project Management Professional (PMP) - Issuer');
  });

  it('draws the points, the talks and the technologies, and no empty heading', () => {
    const page = html(resume.targets[1]);
    expect(page).toContain('<li>Runs the platform on three clouds.</li><li>Resolves escalations.</li>');
    expect(page).not.toContain('Runs payments.');
    expect(page).toContain('<li>Azure Fundamentals, March 2022</li>');
    expect(page).not.toContain('<h2>Projects</h2>');
    const talk = tailorResume(resume, { ...resume.targets[1], talks: ['Global AI'] });
    expect(renderToStaticMarkup(<AtsResume resume={talk} siteUrl="https://www.suzarilshah.uk" />)).toContain(
      '<li>Global AI: Build a chat app, Kuala Lumpur, April 2025</li>'
    );
    expect(html()).toContain('Technologies: React, n8n');
    expect(html()).not.toContain('<h2>Speaking</h2>');
  });

  it('changes the summary and the order with the version', () => {
    const general = html();
    const version = html(resume.targets[0]);
    expect(version).toContain('I design systems on three clouds.');
    expect(version).not.toContain('At Swift, I run payments.');
    expect(version).toContain('Solution Architecture, azure<');
    expect(version.indexOf('Solutions Architect – Professional')).toBeLessThan(version.indexOf('Project Management Professional'));
    for (const fact of ['Runs payments.', 'Support Engineer', 'MEng', 'Docker Captain']) {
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
