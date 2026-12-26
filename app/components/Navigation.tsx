'use client';

import { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import CmsLogo from '@/components/public/CmsLogo';

interface NavItem {
  name: string;
  href: string;
}

const navItems: NavItem[] = [
  { name: 'Home', href: '#home' },
  { name: 'About', href: '#about' },
  { name: 'Experience', href: '#experience' },
  { name: 'Awards', href: '#awards' },
  { name: 'Publications', href: '#publications' },
  { name: 'Community', href: '#community' },
  { name: 'Contact', href: '#contact' },
];

/**
 * CMS links win over the list above when `site_settings.nav_items` is set. An
 * empty list is a choice too: the owner removed every link.
 */
function resolveNavItems(raw: unknown): NavItem[] {
  if (!Array.isArray(raw)) return navItems;
  return raw
    .filter((item: any) => typeof item?.label === 'string' && typeof item?.href === 'string')
    .slice(0, 8)
    .map((item: any) => ({ name: item.label, href: item.href }));
}

export default function Navigation({
  settings,
  sectionBase = '',
}: {
  settings?: any;
  /** Where the `#section` links live. Set it on every page except the home page. */
  sectionBase?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('');
  const button = useRef<HTMLButtonElement>(null);
  const items = resolveNavItems(settings?.nav_items);
  const hrefs = items.map((item) => item.href).join(' ');
  const to = (href: string) => (href.startsWith('#') ? sectionBase + href : href);

  // The section that crosses a line near the top of the window is the current one.
  useEffect(() => {
    if (sectionBase) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entered = entries.find((entry) => entry.isIntersecting);
        if (entered) setActive(`#${entered.target.id}`);
      },
      { rootMargin: '-20% 0px -79% 0px' }
    );
    for (const href of hrefs.split(' ')) {
      const section = href.startsWith('#') && document.getElementById(href.slice(1));
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [hrefs, sectionBase]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-4 z-50 px-4">
      <a
        href="#content"
        className="pointer-events-auto sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-1 focus:z-10 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-full focus:bg-ink focus:px-5 focus:font-semibold focus:text-paper"
      >
        Skip to the content
      </a>
      <nav
        aria-label="Main"
        className="pointer-events-auto relative mx-auto flex w-full max-w-md items-center justify-between gap-6 rounded-full border border-rule bg-paper py-1.5 pl-5 pr-1.5 shadow-float lg:w-fit lg:max-w-none"
      >
        <a href={to('#home')} className="inline-flex min-h-11 items-center">
          <CmsLogo settings={settings} />
        </a>

        {items.length > 0 && (
          <>
            {/* One list for both sizes: a row on a wide screen, a panel below the bar on a small one. */}
            <ul
              id="main-menu"
              className={`${
                open ? 'grid' : 'hidden'
              } absolute inset-x-0 top-full mt-2 rounded-panel border border-rule bg-paper p-2 shadow-float lg:static lg:mt-0 lg:flex lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none`}
            >
              {items.map((item) => (
                <li key={item.name + item.href}>
                  <a
                    href={to(item.href)}
                    aria-current={active === item.href ? 'location' : undefined}
                    onClick={() => setOpen(false)}
                    className="flex min-h-11 items-center whitespace-nowrap rounded-full px-4 font-semibold text-body transition-colors duration-150 hover:text-accent aria-[current]:bg-accent-soft aria-[current]:text-accent lg:px-3 lg:text-note"
                  >
                    {item.name}
                  </a>
                </li>
              ))}
            </ul>
            <button
              ref={button}
              type="button"
              aria-expanded={open}
              aria-controls="main-menu"
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen(!open)}
              className="grid size-11 place-items-center rounded-full text-ink transition-colors duration-150 hover:bg-surface lg:hidden"
            >
              {open ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
            </button>
          </>
        )}
      </nav>
    </header>
  );
}
