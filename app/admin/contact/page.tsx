'use client';

import SectionEditor from '../components/SectionEditor';
import { Field, Input, Textarea } from '../components/ui';
import { contactDetails, type ContactContent } from '@/lib/content/contact';

const LINKS: { key: keyof ContactContent; label: string; hint?: string }[] = [
  { key: 'bookingUrl', label: 'Booking page', hint: 'The main button. Leave it empty to hide the button.' },
  { key: 'linkedin', label: 'LinkedIn' },
  { key: 'github', label: 'GitHub' },
  { key: 'twitter', label: 'X' },
  { key: 'website', label: 'Blog' },
];

export default function ContactPage() {
  return (
    <SectionEditor<ContactContent>
      sectionKey="contact"
      title="Contact"
      description="The last thing a visitor reads: an invitation, your address and a way to book a time."
      // `contactDetails` fills in what was never saved, and reads the older names.
      defaultContent={{} as ContactContent}
      migrate={contactDetails}
      renderForm={(content, onChange) => {
        const set = (key: keyof ContactContent) => (event: { target: { value: string } }) =>
          onChange({ ...content, [key]: event.target.value });
        return (
          <div className="space-y-5">
            <Field label="Small line above the heading" hint="Leave it empty to hide it.">
              <Input value={content.eyebrow || ''} onChange={set('eyebrow')} />
            </Field>
            <Field label="Heading">
              <Input value={content.heading || ''} onChange={set('heading')} />
            </Field>
            <Field label="Text" hint="Say what kind of work you want.">
              <Textarea rows={3} value={content.description || ''} onChange={set('description')} />
            </Field>
            <Field label="Email address" hint="Large, with a copy button.">
              <Input type="email" value={content.email || ''} onChange={set('email')} />
            </Field>
            {LINKS.map(({ key, label, hint }) => (
              <Field key={key} label={label} hint={hint ?? 'https://… Leave it empty to hide the link.'}>
                <Input type="url" value={content[key] || ''} onChange={set(key)} />
              </Field>
            ))}
          </div>
        );
      }}
    />
  );
}
