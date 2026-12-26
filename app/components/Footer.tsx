import CmsLogo from '@/components/public/CmsLogo';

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
}

/**
 * The links come from `site_settings.footer`. A link without a destination is
 * left out: this footer once had two that scrolled nowhere.
 */
export default function Footer({ content, settings, sectionBase = '' }: FooterProps) {
  const links = (content?.links ?? []).filter(
    (link): link is { label: string; href: string } => !!link?.label && !!link?.href
  );
  const words = { logo_text: settings?.logo_text, logo_highlight: settings?.logo_highlight };
  const linkLook =
    'inline-flex min-h-11 items-center whitespace-nowrap underline-offset-4 transition-colors duration-150 hover:text-accent hover:underline';

  return (
    <footer className="border-t border-rule">
      <div className="river flex flex-col gap-x-10 gap-y-4 py-8 text-note lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-base">
            <CmsLogo settings={words} />
          </p>
          <p className="mt-1 text-pretty text-muted">
            © {new Date().getFullYear()}
            {content?.tagline && <> · {content.tagline}</>}
            {content?.note && <> {content.note}</>}
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6">
            {links.map(({ label, href }) => (
              <li key={href + label}>
                <a
                  href={href.startsWith('#') ? sectionBase + href : href}
                  {...(href.startsWith('#') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                  className={linkLook}
                >
                  {label}
                </a>
              </li>
            ))}
            <li>
              <a href="/faq" className={linkLook}>
                Questions and answers
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
