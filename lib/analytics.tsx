'use client';

import { useEffect } from 'react';

// IDs come from the CMS settings table and end up in script URLs, so they are
// checked against their documented shapes first.
const GA_ID = /^G-[A-Z0-9]{4,20}$/i;
const CLARITY_ID = /^[a-z0-9]{6,20}$/i;

const FIRST_INPUT = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'] as const;

function inject(src: string) {
  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

function startGoogleAnalytics(id: string) {
  const w = window as any;
  w.dataLayer = w.dataLayer || [];
  // gtag.js reads the `arguments` object itself, so this cannot be an arrow
  // function pushing an array.
  w.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer.push(arguments);
  };
  w.gtag('js', new Date());
  w.gtag('config', id);
  inject(`https://www.googletagmanager.com/gtag/js?id=${id}`);
}

function startClarity(id: string) {
  const w = window as any;
  w.clarity =
    w.clarity ||
    function clarity() {
      // eslint-disable-next-line prefer-rest-params
      (w.clarity.q = w.clarity.q || []).push(arguments);
    };
  inject(`https://www.clarity.ms/tag/${id}`);
}

/**
 * GA4 and Microsoft Clarity, loaded on the visitor's first interaction.
 *
 * Together they are about 200 KB of script that competes with the page for the
 * main thread while it is still painting. Waiting for the first scroll, tap,
 * key or mouse move keeps them out of LCP and TBT. The cost is that a visitor
 * who leaves without touching the page is not counted.
 */
export function DeferredAnalytics({
  measurementId,
  clarityId,
}: {
  measurementId?: string;
  clarityId?: string;
}) {
  useEffect(() => {
    const ga = measurementId && GA_ID.test(measurementId) ? measurementId : null;
    const clarity = clarityId && CLARITY_ID.test(clarityId) ? clarityId : null;
    if (!ga && !clarity) return;

    const stop = () => FIRST_INPUT.forEach((type) => window.removeEventListener(type, start));
    const start = () => {
      stop();
      if (ga) startGoogleAnalytics(ga);
      if (clarity) startClarity(clarity);
    };
    FIRST_INPUT.forEach((type) => window.addEventListener(type, start, { passive: true }));
    return stop;
  }, [measurementId, clarityId]);

  return null;
}
