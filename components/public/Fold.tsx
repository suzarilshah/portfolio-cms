'use client';

import { useState } from 'react';

/** Text longer than this starts folded: about three lines at the width it is set in. */
const FOLD_AFTER = 260;

/**
 * Long text, cut to three lines until the reader asks for the rest. The whole
 * text is always in the HTML, so a screen reader and a crawler get all of it.
 */
export default function Fold({ text, about }: { text: string; about: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > FOLD_AFTER;
  return (
    <>
      <p className={`max-w-[65ch] whitespace-pre-line text-pretty ${long && !open ? 'line-clamp-3' : ''}`}>{text}</p>
      {long && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="-mb-2 inline-flex min-h-11 items-center text-note font-semibold text-ink underline decoration-rule-strong decoration-1 underline-offset-4 transition-colors duration-150 hover:text-accent hover:decoration-accent"
        >
          {open ? 'Read less' : 'Read more'}
          <span className="sr-only"> about {about}</span>
        </button>
      )}
    </>
  );
}
