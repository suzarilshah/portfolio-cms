'use client';

/**
 * The footer.
 *
 * The previous one carried two links to `#` — "Privacy Policy" and "Terms of
 * Service" — which scrolled nowhere, and a third hardcoded to LinkedIn. Dead
 * links in a footer are the kind of thing nobody notices until a recruiter
 * clicks one, so the list now comes from `site_settings.footer` and a link
 * with no destination simply is not rendered.
 */

import { CONSENT_OPEN_EVENT } from '@/lib/consent';

export interface FooterContent {
  tagline?: string;
  note?: string;
  links?: { label?: string; href?: string }[];
}

interface FooterProps {
  content?: FooterContent | null;
  settings?: { logo_text?: string; logo_highlight?: string } | null;
  /** Where the `#section` links live. Set it on every page except the home page. */
  sectionBase?: string;
  /**
   * The year of the copyright line: `copyrightYear()` from the server page.
   * Do not read the clock here. This component is drawn on the server and again
   * in the browser, and the two clocks give different years at each new year.
   */
  year: number;
}

export default function Footer({ content, settings, sectionBase = '', year }: FooterProps) {
  const logoText = settings?.logo_text || 'SUZARIL';
  const logoHighlight = settings?.logo_highlight || 'SHAH';

  const links = (content?.links ?? []).filter(
    (link): link is { label: string; href: string } => !!link?.label && !!link?.href
  );

  return (
    <footer className="border-t border-slate-200/80 py-12 sm:py-14">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-sm">
            <p className="font-display text-[17px] font-bold tracking-tight">
              <span className="text-slate-900">{logoText}</span>{' '}
              <span className="text-primary-600">{logoHighlight}</span>
            </p>
            {content?.tagline && (
              <p className="mt-2.5 text-[14px] leading-relaxed text-slate-600">{content.tagline}</p>
            )}
          </div>

          {links.length > 0 && (
            <nav aria-label="Footer">
              <ul className="flex flex-wrap gap-x-6 gap-y-2.5">
                {links.map((link) => (
                  <li key={link.href + link.label}>
                    <a
                      href={link.href.startsWith('#') ? sectionBase + link.href : link.href}
                      {...(link.href.startsWith('#')
                        ? {}
                        : { target: '_blank', rel: 'noreferrer' })}
                      className="text-[14px] text-slate-600 transition-colors hover:text-slate-900"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-slate-200/70 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-[11px] text-slate-500">
            © {year} {logoText} {logoHighlight}
            <span aria-hidden> · </span>
            <a href="/faq" className="underline-offset-4 hover:text-slate-900 hover:underline">
              Questions and answers
            </a>
            {/* Shows only when the site asks for consent: see `.consent-settings` in globals.css. */}
            <span className="consent-settings max-sm:mt-1 max-sm:block">
              <span aria-hidden className="max-sm:hidden"> · </span>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))}
                className="-my-2 whitespace-nowrap py-2 underline-offset-4 hover:text-slate-900 hover:underline"
              >
                Cookie settings
              </button>
            </span>
          </p>
          {content?.note && (
            <p className="font-mono text-[11px] text-slate-500">{content.note}</p>
          )}
        </div>
      </div>
    </footer>
  );
}
