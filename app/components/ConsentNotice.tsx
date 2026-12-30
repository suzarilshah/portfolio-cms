'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  CONSENT_EVENT,
  CONSENT_KEY,
  CONSENT_OPEN_EVENT,
  consentText,
  readConsent,
  writeConsent,
  type Consent,
} from '@/lib/consent';

/**
 * The two answers use one class list. "No" must be as easy as "Yes": a strong
 * "Allow" beside a weak "No" link is the usual fault of a cookie notice.
 */
const ANSWER =
  'min-h-11 flex-1 whitespace-nowrap rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 transition-[background-color,transform] duration-150 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 active:scale-[0.97] active:bg-slate-200 motion-reduce:transition-none motion-reduce:active:scale-100';

/**
 * The cookie notice: a card at the bottom left, built like the "Short on time?"
 * hint under the Resume button.
 *
 * The server sends nothing for it. It shows after the page is in the browser,
 * so a crawler reads no notice, the page does not move, and the hero text stays
 * the largest element. It loads with every page: keep Framer Motion out of it.
 */
export default function ConsentNotice({ analytics, recording }: { analytics: boolean; recording: boolean }) {
  const pathname = usePathname() ?? '';
  const [open, setOpen] = useState(false);
  /** Counts the presses of "Cookie settings", so that each one moves the focus. */
  const [asked, setAsked] = useState(0);
  const card = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const text = consentText({ analytics, recording });
  // The CMS and the sign-in screens are the owner's: no notice there.
  const off = !text || /^\/(admin|handler)(\/|$)/.test(pathname);

  useEffect(() => {
    if (off) return;
    if (readConsent() === null) setOpen(true);
    const reopen = () => {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setOpen(true);
      setAsked((n) => n + 1);
    };
    // An answer in another tab is the answer here too.
    const sync = (event: StorageEvent) => {
      if (event.key !== null && event.key !== CONSENT_KEY) return;
      const unanswered = readConsent() === null;
      // The card goes away: do not leave the focus on nothing.
      if (!unanswered && card.current?.contains(document.activeElement)) opener.current?.focus();
      if (!unanswered) opener.current = null;
      setOpen(unanswered);
    };
    window.addEventListener(CONSENT_OPEN_EVENT, reopen);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
      window.removeEventListener('storage', sync);
    };
  }, [off]);

  // The first showing does not take the focus. A press of "Cookie settings" does.
  useEffect(() => {
    if (asked > 0) card.current?.focus();
  }, [asked]);

  if (off || !open) return null;

  const answer = (value: Consent) => {
    writeConsent(value);
    window.dispatchEvent(new Event(CONSENT_EVENT));
    setOpen(false);
    opener.current?.focus();
    opener.current = null;
  };

  return (
    <section
      ref={card}
      tabIndex={-1}
      aria-labelledby="consent-title"
      aria-describedby="consent-text"
      className="consent-notice fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-[60] w-[21rem] max-w-[calc(100%-2rem)] rounded-2xl border border-slate-200/70 bg-white px-[1.125rem] pb-[1.125rem] pt-4 text-left shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 print:hidden"
    >
      <p id="consent-title" className="text-[15px] font-semibold leading-snug text-slate-900">
        Can this site count your visit?
      </p>
      <p id="consent-text" className="mt-1 text-sm leading-normal text-slate-600">
        {text}
      </p>
      <div className="mt-3.5 flex gap-2">
        <button type="button" onClick={() => answer('denied')} className={ANSWER}>
          No, thanks
        </button>
        <button type="button" onClick={() => answer('granted')} className={ANSWER}>
          Allow
        </button>
      </div>
    </section>
  );
}
