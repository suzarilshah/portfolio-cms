import { Calendar, Download } from 'lucide-react';
import { SectionHeading } from '@/components/layout/SectionFrame';
import Action from '@/components/public/Action';
import CopyButton from '@/components/public/CopyButton';
import TextLink from '@/components/public/TextLink';
import { contactDetails } from '@/lib/content/contact';

/**
 * The address itself, a way to copy it, and a way to book a time.
 *
 * There was a form here. It only opened the visitor's own mail program and then
 * said that the message was sent, which was not true for a visitor without one.
 */
export default function ContactSection({ content, settings }: { content?: any; settings?: { resume_url?: string | null } }) {
  const contact = contactDetails(content);
  const profiles = [
    ['LinkedIn', contact.linkedin],
    ['GitHub', contact.github],
    ['X', contact.twitter],
    ['Blog', contact.website],
  ].filter(([, href]) => href);

  return (
    <section id="contact" className="river py-12 sm:py-16">
      <div className="rounded-panel bg-surface px-6 py-10 sm:px-12 sm:py-14">
        <SectionHeading title={contact.heading} eyebrow={contact.eyebrow} standfirst={contact.description} className="mb-8" />

        {contact.email && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <TextLink
              href={`mailto:${contact.email}`}
              className="min-w-0 text-title max-[374px]:text-heading font-bold leading-tight tracking-tight text-ink [overflow-wrap:anywhere]"
            >
              {contact.email}
            </TextLink>
            <CopyButton value={contact.email} label="the email address" />
          </div>
        )}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {contact.bookingUrl && (
            <Action href={contact.bookingUrl} look="primary" icon={<Calendar size={18} aria-hidden />}>
              Book a call
            </Action>
          )}
          {settings?.resume_url && (
            <Action href={settings.resume_url} icon={<Download size={18} aria-hidden />}>
              Download Resume
            </Action>
          )}
        </div>

        {profiles.length > 0 && (
          <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-1 border-t border-rule pt-4">
            {profiles.map(([label, href]) => (
              <li key={label}>
                <TextLink href={href as string} className="inline-flex min-h-11 items-center font-semibold text-ink">
                  {label}
                </TextLink>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
