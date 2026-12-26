export interface ContactContent {
  eyebrow: string;
  heading: string;
  description: string;
  bookingUrl: string;
  email: string;
  linkedin: string;
  github: string;
  twitter: string;
  website: string;
}

export const DEFAULT_CONTACT: ContactContent = {
  eyebrow: '',
  heading: "Let's collaborate",
  description: "Cloud architecture, AI, or community work. I'm always open to connecting.",
  bookingUrl: 'https://suzarilshah.youcanbook.me',
  email: 'shah@suzarilshah.uk',
  linkedin: 'https://linkedin.com/in/suzarilshah',
  github: 'https://github.com/suzarilshah',
  twitter: 'https://x.com/suzarilshah',
  website: 'https://blog.suzarilshah.uk/',
};

export const CONTACT_FIELDS = Object.keys(DEFAULT_CONTACT) as (keyof ContactContent)[];

/** Older rows hold some fields under another name. */
const OLD_NAMES: Partial<Record<keyof ContactContent, string>> = {
  heading: 'title',
  description: 'subtitle',
  bookingUrl: 'booking_url',
};

/**
 * The saved row, with a default for each field that was never saved. An empty
 * field stays empty, because the owner cleared it. The heading is the
 * exception: a section must have one.
 */
export function contactDetails(content: Record<string, any> | null | undefined): ContactContent {
  const entries = CONTACT_FIELDS.map((field) => {
    const saved = content?.[field] ?? content?.[OLD_NAMES[field] ?? field];
    return [field, typeof saved === 'string' ? saved.trim() : DEFAULT_CONTACT[field]];
  });
  const contact = Object.fromEntries(entries) as ContactContent;
  return { ...contact, heading: contact.heading || DEFAULT_CONTACT.heading };
}
