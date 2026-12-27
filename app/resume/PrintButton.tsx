'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import type { ResumeView } from '@/lib/resume-view';
import AtsResume from './AtsResume';

const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600';
const press = 'active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100';
const primary = `inline-flex min-h-11 items-center whitespace-nowrap rounded-full bg-slate-900 px-5 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-slate-700 ${focusRing} ${press}`;

/**
 * "Save as PDF": opens the print window, where "Save as PDF" is a destination
 * in every browser.
 *
 * The paper is not the screen page. It is `AtsResume`, a plain one-column
 * version for applicant tracking systems, added to the document after load so
 * the server HTML has each fact one time. With resume versions in the CMS, the
 * button first asks which one to print.
 */
export default function PrintButton({ resume, siteUrl }: { resume: ResumeView; siteUrl: string }) {
  const [mounted, setMounted] = useState(false);
  const [printed, setPrinted] = useState('');
  const [choice, setChoice] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const pageTitle = useRef('');
  const heading = useId();
  const versions = [{ id: '', label: 'General', note: 'For any role' }, ...resume.targets.map((t) => ({ id: t.id, label: t.label, note: '' }))];

  useEffect(() => {
    setMounted(true);
    // From here on, paper shows the ATS version (see `.ats-resume` in globals.css).
    document.documentElement.setAttribute('data-ats-print', '');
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

  const print = (id: string) => {
    // The paper must hold the chosen version before the print window reads it.
    flushSync(() => setPrinted(id));
    const label = resume.targets.find((target) => target.id === id)?.label;
    // The browser offers the page title as the name of the PDF file.
    pageTitle.current = pageTitle.current || document.title;
    document.title = [resume.name, 'Resume', label].filter(Boolean).join(' - ');
    window.print();
  };

  return (
    <>
      <button
        type="button"
        className={primary}
        onClick={() => (resume.targets.length > 0 ? dialog.current?.showModal() : print(''))}
      >
        Save as PDF
      </button>

      {resume.targets.length > 0 && (
        <dialog
          ref={dialog}
          aria-labelledby={heading}
          onClick={(event) => event.target === dialog.current && dialog.current?.close()}
          className="resume-dialog m-auto w-[min(27rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 text-left text-slate-900 shadow-xl backdrop:bg-slate-900/40"
        >
          <form
            method="dialog"
            className="p-5 sm:p-6"
            onSubmit={(event) => {
              event.preventDefault();
              dialog.current?.close();
              print(choice);
            }}
          >
            <h2 id={heading} className="text-lg font-semibold leading-snug">
              Which role is this resume for?
            </h2>
            <p className="mt-1 text-sm leading-normal text-slate-600">
              Each version has the same facts. The summary, the first skills and the first certifications change.
            </p>
            <fieldset className="mt-4">
              <legend className="sr-only">Resume version</legend>
              {versions.map((version) => (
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
            <p className="mt-4 text-sm leading-normal text-slate-600">
              In the print window, set the destination to &ldquo;Save as PDF&rdquo;.
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-900 transition-[background-color,border-color,transform] duration-150 hover:border-slate-300 hover:bg-slate-50 ${focusRing} ${press}`}
              >
                Cancel
              </button>
              <button type="submit" className={primary}>
                Save as PDF
              </button>
            </div>
          </form>
        </dialog>
      )}

      {mounted &&
        createPortal(
          <AtsResume
            resume={resume}
            target={resume.targets.find((target) => target.id === printed)}
            siteUrl={siteUrl}
          />,
          document.body
        )}
    </>
  );
}
