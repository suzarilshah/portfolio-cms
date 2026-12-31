'use client';

import { useEffect } from 'react';

/**
 * The guard for unsaved work.
 *
 * Three ways lead out of a screen. A reload or a closed tab: the browser asks,
 * through `beforeunload`. A link to another screen: Next changes the page with
 * no reload, so the browser is silent and the guard asks. A button that puts
 * other content in the same form: the screen asks with `discardAllowed`.
 *
 * Not guarded: the Back button of the browser. Next gives no way to stop it.
 */

export const LEAVE_QUESTION = 'Leave this screen? Unsaved changes will be lost.';
export const DISCARD_QUESTION = 'Discard the unsaved changes?';

/** True when a click on this link opens another screen of this site in this tab. */
export function leavesScreen(
  href: string | null | undefined,
  here: string,
  options: { target?: string; modified?: boolean; download?: boolean } = {}
): boolean {
  if (!href || options.modified || options.download) return false;
  if (options.target && options.target !== '_self') return false;
  try {
    const from = new URL(here);
    const to = new URL(href, from);
    // Another site is a real page load, and the browser asks for that itself.
    return to.origin === from.origin && to.pathname !== from.pathname;
  } catch {
    return false;
  }
}

/** Asks only when there is unsaved work. True when the work may go. */
export function discardAllowed(
  dirty: boolean,
  ask: () => boolean = () => window.confirm(DISCARD_QUESTION)
): boolean {
  return !dirty || ask();
}

// One guard for the page, however many forms hold unsaved work. Two listeners
// would ask two times for one click.
const sources = new Set<symbol>();
let installed = false;
let leaving = false;

function install() {
  if (installed) return;
  installed = true;

  window.addEventListener('beforeunload', (event) => {
    // The owner said yes to the question of the guard. Do not ask again.
    if (sources.size > 0 && !leaving) event.preventDefault();
  });

  // In the capture phase, so the answer comes before the router acts.
  document.addEventListener(
    'click',
    (event) => {
      if (sources.size === 0 || event.defaultPrevented || event.button !== 0) return;
      const link = (event.target as Element | null)?.closest?.('a[href]');
      if (!link) return;
      const leaves = leavesScreen(link.getAttribute('href'), window.location.href, {
        target: link.getAttribute('target') ?? undefined,
        download: link.hasAttribute('download'),
        modified: event.metaKey || event.ctrlKey || event.shiftKey || event.altKey,
      });
      if (!leaves) return;

      if (window.confirm(LEAVE_QUESTION)) {
        leaving = true;
        window.setTimeout(() => {
          leaving = false;
        }, 2000);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    },
    true
  );
}

/** Warns before the owner leaves a screen that holds unsaved work. */
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const source = Symbol('unsaved');
    sources.add(source);
    install();
    return () => {
      sources.delete(source);
    };
  }, [dirty]);
}
