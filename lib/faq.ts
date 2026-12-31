import { activeCertifications } from '@/lib/badges';
import { stripHtml } from '@/lib/agent-content';
import { BLOG_URL } from '@/lib/blog';
import { PERSON } from '@/lib/site';
import type { ProjectRow } from '@/lib/projects';

/**
 * The search-result text for /faq. It names the subjects of the questions and
 * no job, so it stays true after a change of role. Keep it at 150 to 160
 * characters: a shorter text is reported as an error by Bing.
 */
export const FAQ_DESCRIPTION = `Questions and answers about ${PERSON.name}: current roles, recognitions, certifications, projects, education, articles and how to book a session.`;

export interface FaqItem {
  question: string;
  answer: string;
  link?: { label: string; href: string };
}

interface FaqSource {
  settings: Record<string, any>;
  /** Visible sections only. */
  content: Record<string, any>;
  projects: ProjectRow[];
  badges: { title?: unknown }[];
}

const text = (value: unknown) => (typeof value === 'string' ? stripHtml(value) : '');
const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);
const join = (parts: string[]) =>
  parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
const sentence = (value: string) => (/[.!?]$/.test(value) ? value : `${value}.`);

/** Both tracks of the experience section. */
export const allRoles = (content: Record<string, any>) => [
  ...list(content.experience?.work_experience ?? content.experience?.jobs),
  ...list(content.experience?.project_management),
];
export const ownerName = (settings: Record<string, any>) => text(settings.identity?.name) || PERSON.name;
/** The address in the visible contact section. */
export const contactEmail = (content: Record<string, any>) => text(content.contact?.email) || PERSON.email;
export const isCurrent = (role: any) => /present|current/i.test(text(role?.period));

/**
 * The questions people and assistants ask about the site owner.
 *
 * Every answer is assembled from CMS fields the page already shows, and a
 * question with no data behind it is left out. So the FAQ needs no upkeep and
 * cannot claim something the portfolio does not.
 */
export function buildFaq({ settings, content, projects, badges }: FaqSource): FaqItem[] {
  const items: FaqItem[] = [];
  const add = (question: string, answer: string, link?: FaqItem['link']) => {
    if (answer) items.push({ question, answer, link });
  };
  const name = ownerName(settings);

  add(`Who is ${name}?`, text(settings.identity?.description) || text(settings.seo_description));

  const current = allRoles(content)
    .filter(isCurrent)
    .map((role) => `${text(role.role)} at ${text(role.company)}`);
  add(
    `Where does ${name} work?`,
    current.length ? `Current roles: ${current.join('; ')}.` : '',
    { label: 'See the full experience', href: '/#experience' }
  );

  const credentials = list(content.hero?.credentials)
    .filter((credential) => credential?.label)
    .map((credential) => text(credential.label) + (credential.issuer ? ` (${text(credential.issuer)})` : ''));
  add(
    `Which professional recognitions does ${name} hold?`,
    credentials.length ? sentence(join(credentials)) : '',
    // They come from the hero, so they can outlive a hidden awards section.
    content.awards
      ? { label: 'See the awards', href: '/#awards' }
      : { label: 'See the portfolio', href: '/' }
  );

  const certifications = content.awards ? activeCertifications(badges) : [];
  add(
    `Which certifications does ${name} hold?`,
    certifications.length
      ? `${certifications.length} current badges on Credly, including ${join(
          certifications.slice(0, 8).map((badge) => badge.name)
        )}.`
      : '',
    { label: 'See the verified credentials', href: '/#awards' }
  );

  add(
    `What has ${name} built?`,
    content.projects
      ? projects.map((project) => sentence(`${text(project.title)}: ${text(project.tagline)}`)).join(' ')
      : '',
    { label: 'See the projects', href: '/#projects' }
  );

  const education = list(content.education?.items);
  add(
    `What did ${name} study?`,
    education.length
      ? `${education.map((item) => `${text(item.degree)}, ${text(item.institution)}`).join('; ')}.`
      : '',
    { label: 'See the education', href: '/#education' }
  );

  const articles = list(content.publications?.articles).length;
  const journals = list(content.publications?.journals).length;
  add(
    `Where can I read articles by ${name}?`,
    articles || journals
      ? `The portfolio lists ${articles} technical articles and ${journals} research papers. New posts are on the blog.`
      : '',
    { label: 'Open the blog', href: BLOG_URL }
  );

  const contact = content.contact ?? {};
  const email = contactEmail(content);
  const booking = text(contact.bookingUrl) || text(contact.booking_url);
  add(
    `How do I contact ${name} or book a session?`,
    content.contact
      ? `${contact.description ? `${sentence(text(contact.description))} ` : ''}Email ${email}${
          booking ? ', or choose a time in the booking calendar' : ''
        }.`
      : '',
    booking ? { label: 'Book a session', href: booking } : { label: 'Send an email', href: `mailto:${email}` }
  );

  return items;
}

export function faqToMarkdown(items: FaqItem[], siteUrl: string): string {
  return items
    .map(({ question, answer, link }) => {
      const href = link?.href.startsWith('/') ? siteUrl + link.href : link?.href;
      return `### ${question}\n\n${answer}${link ? `\n\n[${link.label}](${href})` : ''}`;
    })
    .join('\n\n');
}

export function faqJsonLd(items: FaqItem[], url: string, personId: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${url}#faq`,
    url,
    about: { '@id': personId },
    mainEntity: items.map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  };
}
