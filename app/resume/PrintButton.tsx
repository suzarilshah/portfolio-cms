'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { RESUME_EMAIL_NOTICE, requestResume, type ResumePdf } from '@/lib/resume-request';
import AtsResume from './AtsResume';
import { useResumeRole } from './RoleFilter';

const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600';
const press = 'active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100';
const primary = `inline-flex min-h-11 items-center whitespace-nowrap rounded-full bg-slate-900 px-5 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-slate-700 ${focusRing} ${press}`;

/**
 * "Save as PDF": asks for an email address and, with resume versions in the
 * CMS, for the role. Then it opens the print window, where "Save as PDF" is a
 * destination in every browser.
 *
 * The paper is not the screen page. It is `AtsResume`, a plain one-column
 * version for applicant tracking systems. The page does not hold its text: the
 * server sends one version in return for the address. Until then, paper shows
 * a short note (see page.tsx).
 */
export default function PrintButton({
  name,
  versions,
  siteUrl,
}: {
  name: string;
  versions: { id: string; label: string }[];
  siteUrl: string;
}) {
  const [pdf, setPdf] = useState<ResumePdf | null>(null);
  const { role } = useResumeRole();
  const [choice, setChoice] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const pageTitle = useRef('');
  const id = useId();
  const choices = [{ id: '', label: 'General', note: 'For any role' }, ...versions.map((version) => ({ ...version, note: '' }))];

  useEffect(() => {
    const restoreTitle = () => {
      if (pageTitle.current) document.title = pageTitle.current;
      pageTitle.current = '';
    };
    window.addEventListener('afterprint', restoreTitle);
    return () => {
      document.documentElement.removeAttribute('data-ats-print');
      window.removeEventListener('afterprint', restoreTitle);
    };
  }, []);

  const open = () => {
    // The role that the visitor looks at is the version they most likely want.
    flushSync(() => setChoice(role));
    dialog.current?.showModal();
    // On a short screen the browser gives the focus to the list that scrolls.
    dialog.current?.querySelector<HTMLInputElement>('input:checked, input[type="email"]')?.focus();
  };

  const print = (next: ResumePdf) => {
    // The paper must hold the chosen version before the print window reads it.
    flushSync(() => setPdf(next));
    // From here on, paper shows the ATS version (see `.ats-resume` in globals.css).
    document.documentElement.setAttribute('data-ats-print', '');
    // The browser offers the page title as the name of the PDF file.
    pageTitle.current = pageTitle.current || document.title;
    document.title = [name, 'Resume', next.label].filter(Boolean).join(' - ');
    window.print();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const next = await requestResume({ email, version: choice });
      // Closed while the server worked: the visitor changed their mind.
      if (!dialog.current?.open) return;
      dialog.current.close();
      print(next);
    } catch (reason) {
      setError((reason as Error).message);
      field.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className={primary} onClick={open}>
        Save as PDF
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={`${id}-title`}
        onClick={(event) => event.target === dialog.current && dialog.current?.close()}
        className="resume-dialog m-auto max-h-[calc(100dvh-2rem)] w-[min(27rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 text-left text-slate-900 shadow-xl backdrop:bg-slate-900/40"
      >
        <form className="flex max-h-[calc(100dvh-2rem-2px)] flex-col p-5 sm:p-6" onSubmit={submit}>
          <h2 id={`${id}-title`} className="text-lg font-semibold leading-snug">
            {versions.length > 0 ? 'Which role is this resume for?' : 'Save the resume as PDF'}
          </h2>

          {versions.length > 0 && (
            <>
              <p className="mt-1 text-sm leading-normal text-slate-600">
                Each version is written for one role and shows only what matters for it.
              </p>
              {/* On a short screen the list scrolls, so the email field and the button stay in view. */}
              <div className="-mx-1 mt-3 min-h-[7.5rem] overflow-y-auto px-1 py-1">
                <fieldset>
                  <legend className="sr-only">Resume version</legend>
                  {choices.map((version) => (
                    <label
                      key={version.id}
                      className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-[15px] leading-snug transition-colors ${
                        choice === version.id ? 'bg-slate-100 font-semibold' : 'hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="resume-version"
                        value={version.id}
                        checked={choice === version.id}
                        onChange={() => setChoice(version.id)}
                        className="h-4 w-4 shrink-0 accent-slate-900"
                      />
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        {version.label}
                        {version.note && <span className="font-normal text-slate-600"> · {version.note}</span>}
                      </span>
                    </label>
                  ))}
                </fieldset>
              </div>
            </>
          )}

          <div className="mt-3 shrink-0 border-t border-slate-200 pt-4">
            <label htmlFor={`${id}-email`} className="block text-sm font-semibold">
              Your email address
            </label>
            <input
              ref={field}
              id={`${id}-email`}
              type="email"
              name="email"
              required
              maxLength={254}
              autoComplete="email"
              placeholder="name@company.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError('');
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={`${id}-notice${error ? ` ${id}-error` : ''}`}
              className={`mt-1.5 min-h-11 w-full rounded-lg border bg-white px-3 text-base text-slate-900 placeholder:text-slate-500 ${
                error ? 'border-red-700' : 'border-slate-400'
              } ${focusRing}`}
            />
            <p id={`${id}-error`} role="alert" className="text-sm leading-normal text-red-700 [&:not(:empty)]:mt-1.5">
              {error}
            </p>
            <p id={`${id}-notice`} className="mt-1.5 text-sm leading-normal text-slate-600">
              {RESUME_EMAIL_NOTICE}
            </p>
          </div>

          <div className="mt-4 flex shrink-0 flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-900 transition-[background-color,border-color,transform] duration-150 hover:border-slate-300 hover:bg-slate-50 ${focusRing} ${press}`}
            >
              Cancel
            </button>
            <button type="submit" aria-disabled={busy} className={`${primary} aria-disabled:opacity-60`}>
              {busy ? 'Preparing…' : 'Save as PDF'}
            </button>
          </div>
        </form>
      </dialog>

      {pdf &&
        createPortal(<AtsResume resume={pdf} siteUrl={siteUrl} />, document.body)}
    </>
  );
}
