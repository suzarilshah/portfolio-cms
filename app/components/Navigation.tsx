'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, Home, User, Briefcase, Award, BookOpen, Users, Mail, FileText } from 'lucide-react';

// No #blog entry: that section was removed, so the link scrolled nowhere.
// The real blog lives at blog.suzarilshah.uk and will be surfaced from its
// own feed rather than by an anchor to a section that does not exist.
const navItems = [
  { name: 'Home', href: '#home', icon: Home },
  { name: 'About', href: '#about', icon: User },
  { name: 'Experience', href: '#experience', icon: Briefcase },
  { name: 'Awards', href: '#awards', icon: Award },
  { name: 'Publications', href: '#publications', icon: BookOpen },
  { name: 'Community', href: '#community', icon: Users },
  { name: 'Contact', href: '#contact', icon: Mail },
];

/**
 * CMS links win over the list above when `site_settings.nav_items` is set. An
 * empty list is a choice too: the owner removed every link.
 *
 * The look here is the original, but the links stay database-driven: a
 * hardcoded list is exactly how a link to a deleted #blog section survived on
 * the live site, and the icon is chosen from the href so CMS rows do not have
 * to carry one.
 */
function resolveNavItems(raw: unknown) {
  if (!Array.isArray(raw)) return navItems;
  const iconFor = (href: string) =>
    navItems.find((item) => item.href === href)?.icon || Home;
  return raw
    .filter(
      (item: any) =>
        item && typeof item.label === 'string' && typeof item.href === 'string'
    )
    .slice(0, 8)
    .map((item: any) => ({ name: item.label, href: item.href, icon: iconFor(item.href) }));
}

/** Set after the resume hint showed one time. A browser that cannot store it gets no hint. */
const HINT_KEY = 'resume-hint-seen';

export default function Navigation({ settings }: { settings?: any }) {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hint, setHint] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const items = resolveNavItems(settings?.nav_items);

  const logoText = settings?.logo_text || 'SUZARIL';
  const logoHighlight = settings?.logo_highlight || 'SHAH';
  const logoUrl = settings?.logo_url;

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
      // The hint belongs to the first screen. It goes when the reader moves on.
      if (window.scrollY > 320) setHint(false);

      // Update active section based on scroll position
      const sections = items.map(item => item.href.slice(1));
      const current = sections.find(section => {
        const element = document.getElementById(section);
        if (element) {
          const rect = element.getBoundingClientRect();
          return rect.top <= 150 && rect.bottom >= 150;
        }
        return false;
      });
      if (current) setActiveSection(current);
    };

    // Check if any project modal is open
    const checkModalOpen = () => {
      const modals = document.querySelectorAll('.project-modal');
      const isModalOpen = Array.from(modals).some(modal => {
        // Check if modal has :target pseudo-class by checking computed style
        // or by checking if URL hash matches modal ID
        const hash = window.location.hash;
        return hash && modal.id === hash.slice(1);
      });
      return isModalOpen;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    // Listen for hash changes (when modal opens/closes)
    const handleHashChange = () => {
      const isOpen = checkModalOpen();
      document.body.classList.toggle('modal-open', isOpen);
    };

    window.addEventListener('hashchange', handleHashChange);
    // Check on mount
    handleHashChange();

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  // The resume hint: small, not modal, and one time for each browser. It is
  // added after the page loads, so a crawler and the first paint never see it.
  useEffect(() => {
    let seen = true;
    try {
      seen = window.localStorage.getItem(HINT_KEY) === '1';
    } catch {}
    if (seen) return;

    const timer = window.setTimeout(() => {
      // No hint for a button that is not on the screen (a very narrow phone).
      const button = document.querySelector<HTMLElement>('[data-resume-button]');
      if (!button?.offsetParent) return;
      try {
        window.localStorage.setItem(HINT_KEY, '1');
      } catch {
        return;
      }
      setHint(true);
    }, 1600);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hint) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setHint(false);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [hint]);

  return (
    <>
      {/* Desktop Navigation */}
      <nav
        aria-label="Main"
        className={`nav-drop fixed top-4 left-0 right-0 z-50 transition-all duration-300 px-4 sm:px-6`}
      >
        <div className={`relative max-w-5xl mx-auto rounded-full transition-all duration-300 ${
          scrolled 
            ? 'bg-white/80 backdrop-blur-xl shadow-lg border border-slate-200/50 py-3 px-6' 
            : 'bg-white/50 backdrop-blur-sm border border-transparent py-4 px-6'
        }`}>
          <div className="flex items-center justify-between">
            {/* Logo */}
            <a href="#home" className="relative z-50 group">
              {logoUrl ? (
                <img src={logoUrl} alt={`${logoText} ${logoHighlight}`} className="h-8 w-auto object-contain" />
              ) : (
                <div className="font-display font-bold text-xl tracking-tight flex items-center gap-1">
                  <span className="text-slate-900 group-hover:text-primary-600 transition-colors">{logoText}</span>
                  <span className="text-primary-600 group-hover:text-slate-900 transition-colors">{logoHighlight}</span>
                </div>
              )}
            </a>
            {/* Desktop Menu */}
            <div className="hidden lg:flex items-center gap-1">
              {items.map((item) => (
                <a
                  key={item.name}
                  href={item.href}
                  className={`relative px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 ${
                    activeSection === item.href.slice(1)
                      ? 'text-primary-700 bg-primary-50'
                      : 'text-slate-600 hover:text-primary-600 hover:bg-slate-50'
                  }`}
                >
                  {item.name}
                </a>
              ))}
            </div>

            <div className="relative z-50 flex items-center gap-1 lg:gap-0">
              {/* Resume: the same content as one plain page, at its own address.
                  Under 360px the bar has no room for it; the phone menu has it. */}
              <div className={`relative ${items.length > 0 ? 'max-[359px]:hidden' : ''}`}>
                <Link
                  href="/resume"
                  data-resume-button
                  onClick={() => setHint(false)}
                  className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full bg-slate-900 px-3.5 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 lg:min-h-9 lg:px-4"
                >
                  <FileText size={16} aria-hidden className="hidden min-[400px]:block" />
                  Resume
                </Link>

                {/* Always in the page, so a screen reader hears the hint when it comes. */}
                <div role="status">
                  {hint && (
                    <>
                      <span
                        aria-hidden
                        className="resume-hint pointer-events-none absolute left-1/2 top-full z-[41] mt-[1.375rem] h-3 w-3 -translate-x-1/2 rotate-45 border-l border-t border-slate-200/70 bg-white"
                      />
                      <div
                        className={`resume-hint absolute top-full z-40 mt-7 w-[17.5rem] rounded-2xl border border-slate-200/70 bg-white py-4 pl-[1.125rem] pr-11 text-left shadow-lg lg:right-0 ${
                          items.length > 0 ? '-right-[3.25rem]' : 'right-0'
                        }`}
                      >
                        <p className="text-[15px] font-semibold leading-snug text-slate-900">Short on time?</p>
                        <p className="mt-1 text-sm leading-normal text-slate-600">
                          Resume mode shows my career on one page. You can save it as a PDF.
                        </p>
                        <button
                          type="button"
                          onClick={() => setHint(false)}
                          aria-label="Close this hint"
                          className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-full text-slate-500 transition-colors hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary-600"
                        >
                          <X size={16} aria-hidden />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Mobile Menu Button */}
              {items.length > 0 && (
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    setHint(false);
                    setIsOpen(!isOpen);
                  }}
                  className="lg:hidden p-3 rounded-full hover:bg-slate-100 text-slate-900 transition-colors touch-target"
                  aria-label={isOpen ? 'Close menu' : 'Open menu'}
                >
                  {isOpen ? <X size={24} /> : <Menu size={24} />}
                </motion.button>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 lg:hidden bg-slate-900/20 backdrop-blur-sm"
            onClick={() => setIsOpen(false)}
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25 }}
              className="absolute right-0 top-0 bottom-0 w-72 bg-white shadow-2xl border-l border-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-col gap-2 p-4 mt-20">
                {items.map((item, index) => (
                  <motion.a
                    key={item.name}
                    href={item.href}
                    initial={{ x: 50, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: index * 0.1 }}
                    onClick={() => setIsOpen(false)}
                    className={`flex items-center gap-3 p-4 rounded-xl font-medium transition-all duration-300 touch-target ${
                      activeSection === item.href.slice(1)
                        ? 'bg-primary-50 text-primary-700'
                        : 'hover:bg-slate-50 text-slate-600'
                    }`}
                  >
                    <item.icon size={20} />
                    {item.name}
                  </motion.a>
                ))}
                <Link
                  href="/resume"
                  onClick={() => setIsOpen(false)}
                  className="mt-2 flex items-center gap-3 border-t border-slate-200 p-4 pt-6 font-medium text-slate-900 touch-target"
                >
                  <FileText size={20} aria-hidden />
                  Resume
                </Link>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
