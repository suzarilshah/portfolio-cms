import { beforeEach, describe, expect, it, vi } from 'vitest';

const query = vi.hoisted(() => vi.fn());
const publicContentChanged = vi.hoisted(() => vi.fn());
vi.mock('@/lib/security/database', () => ({ secureDb: { query } }));
vi.mock('@/lib/security/middleware', () => ({ createSecureAPIHandler: (handler: unknown) => handler }));
vi.mock('@/lib/publish', () => ({ publicContentChanged }));

import { POST as saveSettings } from '@/app/api/cms/settings/route';
import { DEFAULT_ABOUT } from '@/app/components/AboutSection';
import { DEFAULT_CONTACT } from '@/app/components/ContactSection';
import { DEFAULT_HERO } from '@/app/components/HeroSection';
import { DEFAULT_PUBLICATIONS } from '@/app/components/PublicationsSection';
import { DEFAULT_SKILLS } from '@/components/SkillsMatrix';
import { RESUME_TARGET_LIMITS } from '@/lib/content/about';
import { SecurityValidator } from '@/lib/security/validation';

/**
 * A text or a list over its limit is an error. The server once cut it and
 * answered "saved": the live SEO keywords end in "CI/CD Pipeli" for that reason.
 */

const text = (length: number) => 'a'.repeat(length);
const validate = (key: string, content: object) => SecurityValidator.validateSectionContent(key, content);

/** Puts `value` at a path such as `work_experience.0.description` in a copy of `base`. */
function put(base: unknown, path: string, value: unknown): any {
  const root: any = JSON.parse(JSON.stringify(base));
  const keys = path.split('.');
  let node = root;
  keys.slice(0, -1).forEach((key, index) => {
    if (node[key] === undefined) node[key] = /^\d+$/.test(keys[index + 1]) ? [] : {};
    node = node[key];
  });
  node[keys[keys.length - 1]] = value;
  return root;
}

const read = (root: any, path: string) => path.split('.').reduce((node, key) => node?.[key], root);

// [section, path of the field, limit, the name in the error, content that the field needs beside it]
const TEXTS: [string, string, number, RegExp, object?][] = [
  ['experience', 'work_experience.0.company', 200, /Work experience 1, company/],
  ['experience', 'work_experience.0.role', 200, /Work experience 1, role/],
  ['experience', 'work_experience.0.period', 100, /Work experience 1, period/],
  ['experience', 'work_experience.0.location', 100, /Work experience 1, location/],
  ['experience', 'work_experience.1.description', 1000, /Work experience 2, description/, { work_experience: [{ company: 'A' }] }],
  ['experience', 'work_experience.0.type', 50, /Work experience 1, type/],
  ['experience', 'project_management.0.company', 200, /Project management 1, company/],
  ['experience', 'project_management.0.role', 200, /Project management 1, role/],
  ['experience', 'project_management.0.period', 100, /Project management 1, period/],
  ['experience', 'project_management.0.location', 100, /Project management 1, location/],
  ['experience', 'project_management.0.description', 1000, /Project management 1, description/],
  ['experience', 'project_management.0.type', 50, /Project management 1, type/],
  ['experience', 'project_management.0.team_size', 50, /Project management 1, team size/],
  ['experience', 'project_management.0.budget', 50, /Project management 1, budget/],
  ['experience', 'jobs.0.title', 200, /Job 1, title/],
  ['experience', 'jobs.0.role', 200, /Job 1, role/],
  ['experience', 'jobs.0.company', 200, /Job 1, company/],
  ['experience', 'jobs.0.description', 1000, /Job 1, description/],
  ['experience', 'jobs.0.period', 100, /Job 1, period/],
  ['experience', 'jobs.0.location', 100, /Job 1, location/],
  ['awards', 'items.0.title', 200, /Item 1, title/],
  ['awards', 'items.0.issuer', 200, /Item 1, issuer/],
  ['awards', 'items.0.year', 20, /Item 1, year/],
  ['awards', 'items.2.description', 1000, /Item 3, description/, { items: [{ title: 'A' }, { title: 'B' }] }],
  ['awards', 'items.0.icon', 50, /Item 1, icon/],
  ['education', 'items.0.degree', 200, /Item 1, degree/],
  ['education', 'items.0.institution', 200, /Item 1, institution/],
  ['education', 'items.0.period', 100, /Item 1, period/],
  ['education', 'items.0.specialization', 200, /Item 1, specialization/],
  ['education', 'items.0.details', 1000, /Item 1, details/],
  ['about', 'quote.text', 300, /Quote/],
  ['about', 'quote.attribution', 200, /Quote attribution/, { quote: { text: 'Words' } }],
  ['about', 'interests.0.label', 40, /Interest 1/],
  ['about', 'benefits.0.title', 80, /Benefit 1, title/],
  ['about', 'benefits.0.text', 240, /Benefit 1, text/],
  ['community', 'communityEvents.0.title', 200, /Community event 1, title/],
  ['community', 'communityEvents.0.date', 100, /Community event 1, date/],
  ['community', 'communityEvents.0.role', 100, /Community event 1, role/],
  ['community', 'communityEvents.0.topic', 500, /Community event 1, topic/],
  ['community', 'communityEvents.0.venue', 200, /Community event 1, venue/],
  ['community', 'communityEvents.0.type', 50, /Community event 1, type/],
  ['community', 'pastEvents.0.title', 200, /Past event 1, title/],
  ['community', 'pastEvents.0.date', 100, /Past event 1, date/],
  ['community', 'mlsaInvolvements.0.title', 200, /MLSA involvement 1, title/],
  ['community', 'mlsaInvolvements.0.date', 100, /MLSA involvement 1, date/],
  ['community', 'mlsaInvolvements.0.type', 50, /MLSA involvement 1, type/],
  ['publications', 'articles.0.title', 500, /Article 1, title/],
  ['publications', 'articles.0.publisher', 200, /Article 1, publisher/],
  ['publications', 'articles.0.date', 50, /Article 1, date/],
  ['publications', 'articles.0.doi', 100, /Article 1, DOI/],
  ['publications', 'journals.0.title', 500, /Journal 1, title/],
  ['publications', 'journals.0.publisher', 200, /Journal 1, publisher/],
  ['publications', 'journals.0.date', 50, /Journal 1, date/],
  ['publications', 'journals.0.doi', 100, /Journal 1, DOI/],
  ['hero', 'credentials.0.label', 60, /Credential 1, name/],
  ['hero', 'credentials.0.issuer', 60, /Credential 1, issuer/, { credentials: [{ label: 'MVP' }] }],
  ['hero', 'credentials.0.since', 20, /Credential 1, since/, { credentials: [{ label: 'MVP' }] }],
  ['hero', 'primary_cta.label', 60, /Primary button, label/],
  ['hero', 'secondary_cta.label', 60, /Secondary button, label/],
  ['contact', 'email', 200, /Email/],
  ['skills', 'eyebrow', 100, /Eyebrow/],
  ['skills', 'heading', 200, /Heading/],
  ['skills', 'intro', 1000, /Introduction/],
  ['skills', 'categories.0.title', 100, /Category 1, title/],
];

describe('a text over its limit', () => {
  it.each(TEXTS)('%s %s: %i characters are kept whole', (key, path, limit, _name, base) => {
    const result = validate(key, put(base ?? {}, path, text(limit)));
    expect(result.errors).toEqual([]);
    expect(read(result.sanitized!.content, path)).toBe(text(limit));
  });

  it.each(TEXTS)('%s %s: one more than %i is an error that names the field', (key, path, limit, name, base) => {
    const result = validate(key, put(base ?? {}, path, text(limit + 1)));
    expect(result.isValid).toBe(false);
    expect(result.sanitized).toBeUndefined();
    const message = result.errors.join(' | ');
    expect(message).toMatch(name);
    expect(message).toContain(`max ${limit} characters`);
    expect(message).toContain(`now ${limit + 1}`);
  });

  it('counts the text after the spaces at the ends are removed', () => {
    const result = validate('skills', { intro: `  ${text(1000)}  ` });
    expect(result.errors).toEqual([]);
    expect(result.sanitized!.content.intro).toBe(text(1000));
  });

  it('reports each long field, not only the first', () => {
    const result = validate('experience', {
      work_experience: [{ company: text(201), description: text(1001) }],
    });
    expect(result.errors).toHaveLength(2);
  });
});

// [section, path of the list, most items, the name in the error, one item]
const LISTS: [string, string, number, RegExp, unknown][] = [
  ['experience', 'work_experience', 20, /Work experience: max 20/, { company: 'A' }],
  ['experience', 'project_management', 20, /Project management: max 20/, { company: 'A' }],
  ['experience', 'jobs', 20, /Jobs: max 20/, { company: 'A' }],
  ['awards', 'items', 20, /Items: max 20/, { title: 'A' }],
  ['community', 'communityEvents', 50, /Community events: max 50/, { title: 'A' }],
  ['community', 'pastEvents', 100, /Past events: max 100/, { title: 'A' }],
  ['community', 'mlsaInvolvements', 50, /MLSA involvements: max 50/, { title: 'A' }],
  ['publications', 'articles', 50, /Articles: max 50/, { title: 'A' }],
  ['publications', 'journals', 50, /Journals: max 50/, { title: 'A' }],
  ['hero', 'credentials', 4, /Credentials: max 4/, { label: 'A' }],
  ['about', 'interests', 6, /Interests: max 6/, { label: 'A' }],
  ['about', 'benefits', 4, /Benefits: max 4/, { title: 'A' }],
  ['skills', 'categories', 12, /Categories: max 12/, { title: 'A', skills: [] }],
];

describe('a list over its limit', () => {
  it.each(LISTS)('%s %s: %i items are all kept', (key, path, most, _name, item) => {
    const result = validate(key, put({}, path, Array(most).fill(item)));
    expect(result.errors).toEqual([]);
    expect(read(result.sanitized!.content, path)).toHaveLength(most);
  });

  it.each(LISTS)('%s %s: one more than %i is an error', (key, path, most, name, item) => {
    const result = validate(key, put({}, path, Array(most + 1).fill(item)));
    expect(result.isValid).toBe(false);
    expect(result.errors.join(' | ')).toMatch(name);
    expect(result.errors.join(' | ')).toContain(`now ${most + 1}`);
  });
});

// [section, path of the word list, most entries, longest entry, the name in the error]
const WORDS: [string, string, number, number, RegExp][] = [
  ['experience', 'work_experience.0.tags', 10, 50, /Work experience 1, tags/],
  ['experience', 'jobs.0.tags', 10, 50, /Job 1, tags/],
  ['experience', 'project_management.0.tags', 10, 50, /Project management 1, tags/],
  ['experience', 'project_management.0.methodologies', 10, 50, /Project management 1, methodologies/],
  ['experience', 'project_management.0.tools', 20, 50, /Project management 1, tools/],
  ['experience', 'project_management.0.key_achievements', 10, 200, /Project management 1, key achievements/],
  ['hero', 'typing_phrases', 20, 100, /Typing phrases/],
  ['about', 'skills', 50, 50, /Skills/],
  ['skills', 'categories.0.skills', 20, 60, /Category 1, skills/],
];

describe('a list of words', () => {
  const words = (count: number) => Array.from({ length: count }, (_, index) => `word ${index}`);

  it.each(WORDS)('%s %s: %i entries of up to %i characters are kept', (key, path, most, each) => {
    const list = [...words(most - 1), text(each)];
    const result = validate(key, put({}, path, list));
    expect(result.errors).toEqual([]);
    expect(read(result.sanitized!.content, path)).toEqual(list);
  });

  it.each(WORDS)('%s %s: more than %i entries is an error', (key, path, most, _each, name) => {
    const result = validate(key, put({}, path, words(most + 1)));
    expect(result.isValid).toBe(false);
    expect(result.errors.join(' | ')).toMatch(name);
    expect(result.errors.join(' | ')).toContain(`max ${most}`);
  });

  // The old code removed the entry and said nothing.
  it.each(WORDS)('%s %s: an entry over the limit is an error, not a removed entry', (key, path, _most, each, name) => {
    const result = validate(key, put({}, path, ['short', text(each + 1)]));
    expect(result.isValid).toBe(false);
    expect(result.errors.join(' | ')).toMatch(name);
    // The length is in the message, as it is for a text field.
    expect(result.errors.join(' | ')).toContain(`max ${each} characters (now ${each + 1})`);
  });

  it('still leaves out an entry that is only spaces', () => {
    const result = validate('experience', { work_experience: [{ company: 'A', tags: ['one', '   ', 'two'] }] });
    expect(result.sanitized!.content.work_experience[0].tags).toEqual(['one', 'two']);
  });
});

describe('a project', () => {
  const project = (extra: object) => SecurityValidator.validateProjectInput({ title: 'Project', ...extra });

  it('keeps an impact text of 80 characters and refuses 81', () => {
    const whole = project({ impact: [{ metric: text(80), value: text(80) }] });
    expect(whole.errors).toEqual([]);
    expect(whole.sanitized.impact).toEqual([{ metric: text(80), value: text(80) }]);

    const long = project({ impact: [{ metric: 'Users', value: text(81) }] });
    expect(long.isValid).toBe(false);
    expect(long.errors.join(' | ')).toMatch(/Impact 1, value must have max 80 characters \(now 81\)/);
  });

  it('refuses an 11th impact row', () => {
    const rows = (count: number) => Array.from({ length: count }, (_, index) => ({ metric: `M${index}`, value: '1' }));
    expect(project({ impact: rows(10) }).sanitized.impact).toHaveLength(10);
    const result = project({ impact: rows(11) });
    expect(result.isValid).toBe(false);
    expect(result.errors.join(' | ')).toMatch(/Impact: max 10 \(now 11\)/);
  });

  it('still leaves out an impact row that is not complete', () => {
    const result = project({ impact: [{ metric: 'Users', value: '' }, { metric: 'Cost', value: '-30%' }] });
    expect(result.sanitized.impact).toEqual([{ metric: 'Cost', value: '-30%' }]);
  });

  it('refuses a technology over 100 characters, where the old code removed it', () => {
    expect(project({ technologies: [text(100)] }).sanitized.technologies).toEqual([text(100)]);
    const result = project({ technologies: ['Azure', text(101)] });
    expect(result.isValid).toBe(false);
    expect(result.errors.join(' | ')).toMatch(/Technologies: "a{30}…" must have max 100 characters \(now 101\)/);
  });

  it('refuses a 21st technology', () => {
    const list = Array.from({ length: 21 }, (_, index) => `Tech ${index}`);
    expect(project({ technologies: list.slice(0, 20) }).sanitized.technologies).toHaveLength(20);
    expect(project({ technologies: list }).errors.join(' | ')).toMatch(/Technologies: max 20 \(now 21\)/);
  });
});

describe('a resume version', () => {
  const errors = (version: object) =>
    validate('about', { resume_targets: [{ label: 'Architect', ...version }] }).errors.join(' | ');

  it('gives the length of a long entry and of a long list, as each other word list does', () => {
    const limits = RESUME_TARGET_LIMITS;
    expect(errors({ skills: [text(limits.skill + 1)] })).toContain(
      `must have max ${limits.skill} characters (now ${limits.skill + 1})`
    );
    const many = Array.from({ length: limits.skills + 1 }, (_, index) => `Skill ${index}`);
    expect(errors({ skills: many })).toContain(`skills: max ${limits.skills} (now ${limits.skills + 1})`);
  });
});

/**
 * The cleaner starts again at each "<", so its time grows with the square of
 * the length: 8 KB took 17 ms and 128 KB took 3.6 seconds. A text over its
 * limit is refused, so the cleaner must not get it. The count of characters
 * takes no time.
 */
describe('a very long text', () => {
  const huge = '<script>'.repeat(16000);
  const version = (extra: object) => ({ resume_targets: [{ label: 'Architect', ...extra }] });

  // [what is sent, the call that tests it]
  const CASES: [string, () => { isValid: boolean; errors: string[] }][] = [
    ['a text of a list item', () => validate('experience', { work_experience: [{ company: 'A', description: huge }] })],
    ['a text of a section', () => validate('skills', { intro: huge })],
    ['an entry of a word list', () => validate('experience', { work_experience: [{ company: 'A', tags: [huge] }] })],
    ['the role of a resume version', () => validate('about', { resume_targets: [{ label: huge }] })],
    ['the summary of a resume version', () => validate('about', version({ summary: huge }))],
    ['the headline of a resume version', () => validate('about', version({ headline: huge }))],
    ['a skill of a resume version', () => validate('about', version({ skills: [huge] }))],
    ['a point of a resume version', () => validate('about', version({ experience: [{ company: 'Swift', bullets: [huge] }] }))],
    ['an impact text of a project', () => SecurityValidator.validateProjectInput({ title: 'P', impact: [{ metric: huge, value: '1' }] })],
    ['a technology of a project', () => SecurityValidator.validateProjectInput({ title: 'P', technologies: [huge] })],
  ];

  it.each(CASES)('%s: is refused, and the cleaner does not get it', (_name, run) => {
    const cleaner = vi.spyOn(SecurityValidator, 'sanitizeHtml');
    try {
      const result = run();
      expect(result.isValid).toBe(false);
      expect(result.errors.join(' | ')).toMatch(/must have max \d+ characters/);
      const longest = Math.max(0, ...cleaner.mock.calls.map(([value]) => value.length));
      expect(longest).toBeLessThan(1000);
    } finally {
      cleaner.mockRestore();
    }
  });

  // Each field of the table above, so a new field cannot bring the slow path back.
  it.each(TEXTS)('%s %s: is refused, and the cleaner does not get it', (key, path, _limit, _name, base) => {
    const cleaner = vi.spyOn(SecurityValidator, 'sanitizeHtml');
    try {
      expect(validate(key, put(base ?? {}, path, huge)).isValid).toBe(false);
      expect(Math.max(0, ...cleaner.mock.calls.map(([value]) => value.length))).toBeLessThan(1000);
    } finally {
      cleaner.mockRestore();
    }
  });

  it('still cleans a text that is at its limit', () => {
    const markup = `<b>${text(993)}</b>`;
    const result = validate('skills', { intro: markup });
    expect(result.errors).toEqual([]);
    expect(result.sanitized!.content.intro).toBe(text(993));
  });
});

describe('the settings', () => {
  const post = (body: unknown) =>
    new Request('https://site.example/api', { method: 'POST', body: JSON.stringify(body) }) as never;

  const save = async (body: object) => {
    query.mockResolvedValue([{ id: 1 }]);
    const response = await saveSettings(post(body));
    const update = query.mock.calls.find(([sql]) => String(sql).includes('UPDATE site_settings'));
    return { response, update };
  };

  beforeEach(() => {
    query.mockReset();
    publicContentChanged.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  // [field, limit, the name in the error, position of the value in the UPDATE]
  const FIELDS: [string, number, RegExp, number][] = [
    ['logo_text', 100, /Logo text/, 0],
    ['logo_highlight', 50, /Logo highlight/, 1],
    ['seo_title', 200, /Site title/, 7],
    ['seo_description', 500, /Meta description/, 8],
    ['seo_keywords', 300, /Keywords/, 9],
  ];

  it.each(FIELDS)('%s: %i characters are saved whole', async (field, limit, _name, position) => {
    const { response, update } = await save({ [field]: text(limit) });
    expect(response.status).toBe(200);
    expect(update?.[1][position]).toBe(text(limit));
  });

  it.each(FIELDS)('%s: one more than %i is refused, and nothing is saved', async (field, limit, name) => {
    const { response, update } = await save({ [field]: text(limit + 1) });
    expect(response.status).toBe(400);
    const { error } = await response.json();
    expect(error).toMatch(name);
    expect(error).toContain(`max ${limit} characters (now ${limit + 1})`);
    expect(update).toBeUndefined();
    expect(publicContentChanged).not.toHaveBeenCalled();
  });

  // [the body, the name in the error]
  const NESTED: [object, RegExp][] = [
    [{ footer: { tagline: text(201) } }, /Footer tagline must have max 200/],
    [{ footer: { note: text(201) } }, /Footer small print must have max 200/],
    [{ identity: { name: text(121) } }, /Full name must have max 120/],
    [{ identity: { job_title: text(121) } }, /Job title must have max 120/],
    [{ identity: { employer: text(121) } }, /Employer must have max 120/],
    [{ identity: { locality: text(121) } }, /City must have max 120/],
    [{ identity: { country: text(9) } }, /Country must have max 8/],
    [{ nav_items: [{ label: text(61), href: '#about' }] }, /menu or footer link.*max 60/],
    [{ footer: { links: [{ label: text(61), href: '#about' }] } }, /menu or footer link.*max 60/],
  ];

  it.each(NESTED)('refuses %j', async (body, name) => {
    const { response, update } = await save(body);
    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(name);
    expect(update).toBeUndefined();
  });

  it('refuses a 9th menu link, where the old code removed it', async () => {
    const links = Array.from({ length: 9 }, (_, index) => ({ label: `Link ${index}`, href: '#about' }));
    const { response } = await save({ nav_items: links });
    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/Menu links: max 8 \(now 9\)/);

    query.mockReset();
    const saved = await save({ nav_items: links.slice(0, 8) });
    expect(saved.response.status).toBe(200);
    expect(JSON.parse(saved.update?.[1][15])).toHaveLength(8);
  });
});

describe('the start values of the editors', () => {
  // An editor starts its form from these. One over a limit would make the
  // first save of that screen fail.
  it.each([
    ['hero', DEFAULT_HERO],
    ['about', DEFAULT_ABOUT],
    ['contact', DEFAULT_CONTACT],
    ['publications', DEFAULT_PUBLICATIONS],
    ['skills', DEFAULT_SKILLS],
  ] as [string, object][])('%s passes the limits', (key, content) => {
    expect(validate(key, content).errors).toEqual([]);
  });
});
