import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

// The editors hand their start values and their form to SectionEditor. The
// tests read both from here, with no network and no browser.
const editor = vi.hoisted(() => ({ props: null as any }));
vi.mock('@/app/admin/components/SectionEditor', () => ({
  default: (props: any) => {
    editor.props = props;
    return null;
  },
}));

import AboutEditor from '@/app/admin/about/page';
import AwardsEditor from '@/app/admin/awards/page';
import CommunityEditor from '@/app/admin/community/page';
import ContactEditor from '@/app/admin/contact/page';
import EducationEditor from '@/app/admin/education/page';
import ExperienceEditor from '@/app/admin/experience/page';
import HeroEditor from '@/app/admin/hero/page';
import PublicationsEditor from '@/app/admin/publications/page';
import SkillsEditor from '@/app/admin/skills/page';
import AboutSection, { DEFAULT_ABOUT } from '@/app/components/AboutSection';
import AwardsSection from '@/app/components/AwardsSection';
import CommunitySection from '@/app/components/CommunitySection';
import ContactSection, { DEFAULT_CONTACT } from '@/app/components/ContactSection';
import EducationSection from '@/app/components/EducationSection';
import ExperienceSection from '@/app/components/ExperienceSection';
import HeroSection, { DEFAULT_CREDENTIALS, DEFAULT_HERO } from '@/app/components/HeroSection';
import PublicationsSection, { DEFAULT_PUBLICATIONS } from '@/app/components/PublicationsSection';
import SkillsMatrix, { DEFAULT_SKILLS } from '@/components/SkillsMatrix';
import { StructuredData } from '@/components/StructuredData';
import { heroForEditor } from '@/lib/content/hero';
import { SecurityValidator } from '@/lib/security/validation';

const html = (node: ReactElement) => renderToStaticMarkup(node);
const escaped = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const saved = (key: string, content: unknown) =>
  (SecurityValidator.validateSectionContent(key, content) as any).sanitized.content;
const startValues = (Editor: () => ReactElement | null) => {
  editor.props = null;
  html(<Editor />);
  return editor.props;
};
const person = (node: ReactElement) => {
  const json = html(node).match(/<script[^>]*>([\s\S]*?)<\/script>/)![1];
  return JSON.parse(json)['@graph'].find((item: any) => item['@type'] === 'Person');
};

// A default is for a field that was never saved. A list, a link or a text that
// the owner cleared stays away: the text in the code must not come back.
describe('the save keeps a cleared value', () => {
  it.each([
    ['hero', { subheadline: '', description: '', credentials: [], typing_phrases: [] }],
    ['about', { bio: '', eyebrow: '' }],
    ['skills', { eyebrow: '', intro: '', categories: [] }],
    ['awards', { subtitle: '' }],
    ['experience', { subtitle: '' }],
    ['publications', { description: '', articles: [], journals: [] }],
    ['contact', { email: '', bookingUrl: '', linkedin: '', github: '', twitter: '', website: '' }],
  ])('in the %s section', (key, cleared) => {
    expect(saved(key, cleared)).toEqual(cleared);
  });

  it('but not an empty title: a section keeps its standard heading', () => {
    expect(saved('awards', { title: '', subtitle: '' })).toEqual({ subtitle: '' });
    expect(saved('hero', { headline: '' })).toEqual({});
    expect(saved('skills', { heading: '' })).toEqual({});
  });

  it('and still refuses a text that is too long', () => {
    const result = SecurityValidator.validateSectionContent('hero', { subheadline: 'x'.repeat(301) }) as any;
    expect(result.isValid).toBe(false);
  });
});

describe('hero', () => {
  const full = { subheadline: 'Strapline', description: 'Paragraph', typing_phrases: [], credentials: [] };

  it('shows the standard credentials only when none were ever saved', () => {
    expect(html(<HeroSection />)).toContain('AWS Community Builder');
    expect(html(<HeroSection content={{ credentials: [{ label: 'Only one' }] }} />)).not.toContain('AWS Community Builder');
  });

  it('shows no credential belt after the owner removes all credentials', () => {
    const page = html(<HeroSection content={full} />);
    for (const credential of DEFAULT_CREDENTIALS) expect(page).not.toContain(credential.label);
    expect(page).not.toContain('marquee');
  });

  it('shows no strapline and no paragraph after the owner empties them', () => {
    const page = html(<HeroSection content={{ ...full, subheadline: '', description: '' }} />);
    expect(page).not.toContain(escaped(DEFAULT_HERO.subheadline));
    expect(page).not.toContain(escaped(DEFAULT_HERO.description));
    expect(page).not.toContain('tracking-widest text-primary-600');
    expect(page).not.toMatch(/<p class="text-base sm:text-lg[^"]*"><\/p>/);
  });

  it('shows the standard strapline and paragraph when none were ever saved', () => {
    const page = html(<HeroSection content={{ credentials: [] }} />);
    expect(page).toContain(escaped(DEFAULT_HERO.subheadline));
    expect(page).toContain(escaped(DEFAULT_HERO.description));
  });

  it('keeps the headline: the page needs its main heading', () => {
    expect(html(<HeroSection content={{ ...full, headline: '' }} />)).toContain(escaped(DEFAULT_HERO.headline));
  });

  it('gives the editor an emptied strapline as empty, and an old tagline as the strapline', () => {
    expect(heroForEditor({ subheadline: '' }).subheadline).toBe('');
    expect(heroForEditor({ subheadline: '', tagline: 'Old' }).subheadline).toBe('');
    expect(heroForEditor({ tagline: 'Old' }).subheadline).toBe('Old');
    expect(heroForEditor({}).subheadline).toBe(DEFAULT_HERO.subheadline);
  });
});

describe('structured data', () => {
  const identity = { name: 'A Person', job_title: 'Engineer', employer: 'Acme', locality: 'Ipoh', country: 'MY' };

  it('claims no credential that the owner removed', () => {
    expect(person(<StructuredData identity={identity} credentials={[]} />).hasCredential).toBeUndefined();
  });

  it('claims no credential from the code when none were ever saved', () => {
    expect(person(<StructuredData identity={identity} />).hasCredential).toBeUndefined();
  });

  it('lists the saved credentials', () => {
    const saved = person(<StructuredData identity={identity} credentials={[{ label: 'Saved one' }]} />);
    expect(saved.hasCredential.map((item: any) => item.name)).toEqual(['Saved one']);
  });

  it('leaves out a job title, an employer and a place that the owner emptied', () => {
    const cleared = person(
      <StructuredData identity={{ name: 'A Person', job_title: '', employer: '', locality: '', country: '' }} />
    );
    expect(cleared.jobTitle).toBeUndefined();
    expect(cleared.worksFor).toBeUndefined();
    expect(cleared.address).toBeUndefined();
  });

  it('keeps one part of the place when the other is empty', () => {
    const half = person(<StructuredData identity={{ ...identity, locality: '' }} />);
    expect(half.address).toEqual({ '@type': 'PostalAddress', addressCountry: 'MY' });
  });

  it('prints the saved job title, employer and place', () => {
    const full = person(<StructuredData identity={identity} />);
    expect(full.jobTitle).toBe('Engineer');
    expect(full.worksFor).toEqual([{ '@type': 'Organization', name: 'Acme' }]);
    expect(full.address).toEqual({ '@type': 'PostalAddress', addressLocality: 'Ipoh', addressCountry: 'MY' });
  });
});

describe('contact', () => {
  const links = ['bookingUrl', 'linkedin', 'github', 'twitter', 'website'] as const;

  it('shows the standard links and address when none were ever saved', () => {
    const page = html(<ContactSection />);
    for (const key of links) expect(page).toContain(`href="${DEFAULT_CONTACT[key]}"`);
    expect(page).toContain(`mailto:${DEFAULT_CONTACT.email}`);
    expect(page).toContain('<form');
  });

  it.each(links)('leaves out the %s link after the owner empties it', (key) => {
    const page = html(<ContactSection content={{ [key]: '' }} />);
    expect(page).not.toContain(`href="${DEFAULT_CONTACT[key]}"`);
    for (const other of links.filter((link) => link !== key)) {
      expect(page).toContain(`href="${DEFAULT_CONTACT[other]}"`);
    }
  });

  it('shows no booking card without a booking link', () => {
    expect(html(<ContactSection content={{ bookingUrl: '' }} />)).not.toContain('Book a Session');
  });

  it('shows no social block when all four profiles are empty', () => {
    const page = html(<ContactSection content={{ linkedin: '', github: '', twitter: '', website: '' }} />);
    expect(page).not.toContain('Connect on Social');
  });

  // The form opens a mail to this address. Without it the form can send nothing.
  it('shows no address and no form after the owner empties the address', () => {
    const page = html(<ContactSection content={{ email: '' }} />);
    expect(page).not.toContain('mailto:');
    expect(page).not.toContain(DEFAULT_CONTACT.email);
    expect(page).not.toContain('<form');
    expect(page).toContain('Book a Session');
    // One column: the other half of the grid would be empty.
    expect(page).not.toContain('lg:grid-cols-2');
    expect(html(<ContactSection />)).toContain('lg:grid-cols-2');
  });
});

describe('publications', () => {
  const article = { title: 'Saved article', publisher: 'A blog', date: '2025', link: 'https://example.com/a' };
  const journal = { title: 'Saved paper', publisher: 'A journal', date: '2024', link: 'https://example.com/j' };

  it('shows the standard lists only when none were ever saved', () => {
    expect(html(<PublicationsSection />)).toContain(escaped(DEFAULT_PUBLICATIONS.articles[0].title));
  });

  it('shows no article from the code after the owner removes all articles', () => {
    const page = html(<PublicationsSection content={{ articles: [], journals: [journal] }} />);
    for (const item of DEFAULT_PUBLICATIONS.articles) expect(page).not.toContain(escaped(item.title));
    expect(page).not.toContain('Technical Articles');
    // The first list that has items opens.
    expect(page).toContain('Saved paper');
  });

  it('shows no paper from the code after the owner removes all papers', () => {
    const page = html(<PublicationsSection content={{ articles: [article], journals: [] }} />);
    for (const item of DEFAULT_PUBLICATIONS.journals) expect(page).not.toContain(escaped(item.title));
    expect(page).not.toContain('Research Journals');
    expect(page).toContain('Saved article');
  });

  it('keeps the blog tab when both lists are empty', () => {
    const page = html(<PublicationsSection content={{ articles: [], journals: [] }} />);
    expect(page).toContain('Blog Posts');
    expect(page).not.toContain('Technical Articles');
    expect(page).not.toContain('Research Journals');
  });

  it('shows no introduction after the owner empties it', () => {
    const page = html(<PublicationsSection content={{ description: '' }} />);
    expect(page).not.toContain(escaped(DEFAULT_PUBLICATIONS.description));
    expect(html(<PublicationsSection />)).toContain(escaped(DEFAULT_PUBLICATIONS.description));
  });
});

describe('skills', () => {
  it('shows no category from the code after the owner removes all categories', () => {
    const page = html(<SkillsMatrix content={{ categories: [] }} />);
    for (const category of DEFAULT_SKILLS.categories) expect(page).not.toContain(escaped(category.title));
    // The hidden summary for screen readers is fixed text. It goes too.
    expect(page).not.toContain('Complete Skills List');
    expect(html(<SkillsMatrix />)).toContain(escaped(DEFAULT_SKILLS.categories[0].title));
    expect(html(<SkillsMatrix />)).toContain('Complete Skills List');
  });

  it('shows no eyebrow and no introduction after the owner empties them', () => {
    const page = html(<SkillsMatrix content={{ eyebrow: '', intro: '' }} />);
    expect(page).not.toContain(escaped(DEFAULT_SKILLS.eyebrow));
    expect(page).not.toContain(escaped(DEFAULT_SKILLS.intro));
    expect(page).not.toContain('bg-primary-100 text-primary-700 rounded-full');
    expect(page).not.toMatch(/<p class="text-xl[^"]*"><\/p>/);
    expect(page).toContain(escaped(DEFAULT_SKILLS.heading));
  });
});

describe('about', () => {
  it('shows no biography and no eyebrow after the owner empties them', () => {
    const page = html(<AboutSection content={{ bio: '', eyebrow: '' }} />);
    expect(page).not.toContain(escaped(DEFAULT_ABOUT.bio.slice(0, 60)));
    expect(page).not.toContain(escaped(DEFAULT_ABOUT.eyebrow));
    expect(page).not.toContain('whitespace-pre-line');
  });

  it('shows the standard ones when none were ever saved', () => {
    const page = html(<AboutSection />);
    expect(page).toContain(escaped(DEFAULT_ABOUT.bio.slice(0, 60)));
    expect(page).toContain(escaped(DEFAULT_ABOUT.eyebrow));
  });
});

describe('section introductions', () => {
  const standard = (Section: any) => {
    const withText = html(<Section content={{ subtitle: 'A saved introduction' }} />);
    expect(withText).toContain('A saved introduction');
    return html(<Section />);
  };

  it.each([
    ['awards', AwardsSection, 'Acknowledged by industry giants'],
    ['experience', ExperienceSection, 'A track record of engineering excellence'],
    ['education', EducationSection, 'research as a pillar rather than an afterthought'],
    ['community', CommunitySection, 'across the regional tech ecosystem'],
    ['contact', ContactSection, 'always open to connecting'],
  ])('%s: an emptied introduction stays away', (_name, Section: any, text) => {
    expect(standard(Section)).toContain(text);
    expect(html(<Section content={{ subtitle: '' }} />)).not.toContain(text);
  });
});

// An editor that starts a field empty clears it on the first save, because the
// page showed the standard text for it. So each editor starts from the texts
// that the page shows.
describe('editor start values', () => {
  const CLEARABLE = [
    'subheadline', 'description', 'subtitle', 'intro', 'bio', 'eyebrow',
    'email', 'bookingUrl', 'linkedin', 'github', 'twitter', 'website',
  ];
  const editors: [string, () => ReactElement | null, () => ReactElement][] = [
    ['hero', HeroEditor, () => <HeroSection />],
    ['about', AboutEditor, () => <AboutSection />],
    ['skills', SkillsEditor, () => <SkillsMatrix />],
    ['awards', AwardsEditor, () => <AwardsSection />],
    ['experience', ExperienceEditor, () => <ExperienceSection />],
    ['education', EducationEditor, () => <EducationSection />],
    ['community', CommunityEditor, () => <CommunitySection />],
    ['publications', PublicationsEditor, () => <PublicationsSection />],
    ['contact', ContactEditor, () => <ContactSection />],
  ];

  it.each(editors)('%s: no field that can be emptied starts empty, and each is on the page', (_key, Editor, page) => {
    const { defaultContent } = startValues(Editor);
    const shown = html(page());
    for (const field of CLEARABLE) {
      if (!(field in defaultContent)) continue;
      const value = defaultContent[field] as string;
      expect(value, field).not.toBe('');
      // The address shows as a mailto link; the rest shows as it is.
      expect(shown, field).toContain(escaped(value.split('\n')[0]));
    }
  });

  it('hero: starts with the strapline, the phrases and the credentials that the page shows', () => {
    const { defaultContent } = startValues(HeroEditor);
    expect(defaultContent.subheadline).toBe(DEFAULT_HERO.subheadline);
    expect(defaultContent.typing_phrases).toEqual(DEFAULT_HERO.typing_phrases);
    expect(defaultContent.credentials).toEqual(DEFAULT_CREDENTIALS);
    expect(defaultContent.credentials.length).toBeGreaterThan(0);
  });

  it('hero: says what an empty credential list does', () => {
    const { renderForm } = startValues(HeroEditor);
    const form = html(renderForm({ ...DEFAULT_HERO, credentials: [] }, () => {}));
    expect(form).not.toContain('fall back');
    expect(form).toContain('shows no credentials');
  });

  it('skills: an empty category list stays empty in the form', () => {
    const { renderForm } = startValues(SkillsEditor);
    const form = html(renderForm({ ...DEFAULT_SKILLS, categories: [] }, () => {}));
    for (const category of DEFAULT_SKILLS.categories) expect(form).not.toContain(escaped(category.title));
    expect(form).toContain('0/12');
  });

  it('publications: starts with the lists that the page shows', () => {
    const { defaultContent } = startValues(PublicationsEditor);
    expect(defaultContent.articles).toEqual(DEFAULT_PUBLICATIONS.articles);
    expect(defaultContent.journals).toEqual(DEFAULT_PUBLICATIONS.journals);
  });

  it('contact: starts with the links that the page shows', () => {
    expect(startValues(ContactEditor).defaultContent).toEqual(DEFAULT_CONTACT);
  });
});
