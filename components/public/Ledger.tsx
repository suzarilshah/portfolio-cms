'use client';

import { useState, type ReactNode } from 'react';
import { displayPeriod } from '@/lib/dates';

/**
 * Dated facts, one for each row, with the date in a column of its own.
 *
 * Jobs, degrees, awards, articles and talks all use it, so the dates line up
 * from the top of the page to the bottom. A date that repeats the row above
 * is kept for a screen reader and left out for the eye.
 *
 * Rows after `visible` stay in the HTML with `hidden`: a crawler cannot press
 * the button, and it must still read them.
 */
export interface LedgerItem {
  when?: string;
  body: ReactNode;
  /** A second fact. It has a third column on a wide screen, and is under the body on others. */
  aside?: ReactNode;
}

export default function Ledger({
  items,
  visible = Infinity,
  noun,
  narrow = false,
}: {
  items: LedgerItem[];
  visible?: number;
  /** What the rows are, in the plural: "awards". Read in the button. */
  noun: string;
  /** For a list that shares its line with another. */
  narrow?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const withAside = items.some(({ aside }) => aside);
  const columns = narrow
    ? 'gap-y-0.5 py-3.5 sm:grid-cols-[8.5rem_minmax(0,1fr)]'
    : `gap-y-1 py-5 sm:grid-cols-[8.5rem_minmax(0,1fr)] lg:gap-x-12 ${
        withAside ? 'lg:grid-cols-[8.5rem_minmax(0,1fr)_minmax(0,20rem)]' : ''
      }`;

  return (
    <>
      <ul className="border-b border-rule">
        {items.map(({ when = '', body, aside }, index) => {
          const repeats = index > 0 && when !== '' && items[index - 1].when === when;
          return (
            <li
              key={index}
              hidden={!open && index >= visible}
              className={`grid gap-x-6 border-t border-rule ${columns}`}
            >
              <p className={`text-note tabular-nums text-muted sm:pt-0.5 ${repeats ? 'sm:sr-only' : ''}`}>
                {displayPeriod(when)}
              </p>
              <div className="min-w-0 sm:col-start-2">{body}</div>
              {aside && <div className="min-w-0 text-pretty sm:col-start-2 lg:col-start-3 lg:pt-0.5">{aside}</div>}
            </li>
          );
        })}
      </ul>
      {items.length > visible && (
        <ShowAll open={open} total={items.length} noun={noun} onToggle={() => setOpen(!open)} />
      )}
    </>
  );
}

export function ShowAll({
  open,
  total,
  noun,
  onToggle,
}: {
  open: boolean;
  total: number;
  noun: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className="mt-4 inline-flex min-h-11 items-center font-semibold text-ink underline decoration-rule-strong decoration-1 underline-offset-4 transition-colors duration-150 hover:text-accent hover:decoration-accent"
    >
      {open ? `Show fewer ${noun}` : `Show all ${total} ${noun}`}
    </button>
  );
}
