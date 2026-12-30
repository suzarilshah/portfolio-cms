'use client';

import { useEffect } from 'react';
import { analyticsCookieNames, analyticsGate, readConsent } from '@/lib/consent';
import { validSiteId } from '@/lib/seo/site-ids';

function inject(src: string) {
  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

/** True after the scripts are in the page. They are added one time only. */
let loaded = false;

function startGoogleAnalytics(id: string) {
  const w = window as any;
  w[`ga-disable-${id}`] = false;
  if (loaded) {
    w.gtag('consent', 'update', { analytics_storage: 'granted' });
    return;
  }
  w.dataLayer = w.dataLayer || [];
  // gtag.js reads the `arguments` object itself, so this cannot be an arrow
  // function pushing an array.
  w.gtag = function gtag() {
    w.dataLayer.push(arguments);
  };
  // The visitor agreed to visit counts, not to advertising. This must come
  // before `config`.
  w.gtag('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  w.gtag('js', new Date());
  // Visit counts only. The ID is not linked to Google's advertising profiles.
  w.gtag('config', id, { allow_google_signals: false, allow_ad_personalization_signals: false });
  inject(`https://www.googletagmanager.com/gtag/js?id=${id}`);
}

function stopGoogleAnalytics(id: string) {
  const w = window as any;
  w[`ga-disable-${id}`] = true;
  w.gtag?.('consent', 'update', { analytics_storage: 'denied' });
}

function startClarity(id: string) {
  const w = window as any;
  w.clarity =
    w.clarity ||
    function clarity() {
      (w.clarity.q = w.clarity.q || []).push(arguments);
    };
  // Clarity's consent call (consentv2). Without it, Clarity sets no cookie for a
  // visitor in the UK or the EU. Nothing goes to Microsoft Advertising.
  // A second "Allow" in one page comes after `stopClarity`: start the recording again.
  if (loaded) w.clarity('start');
  w.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
  if (!loaded) inject(`https://www.clarity.ms/tag/${id}`);
}

/**
 * The consent call alone is not a stop: Clarity then records without cookies
 * until the visitor leaves the page (measured on the live site). `stop` ends
 * the recording; `start` in `startClarity` is its opposite.
 */
export function stopClarity() {
  const clarity = (window as any).clarity;
  if (!clarity) return;
  clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
  clarity('stop');
}

/** Removes the cookies that the two tools set on this site. */
function forgetCookies() {
  const labels = location.hostname.split('.');
  // A cookie is removed only with the domain it was set with: try each parent.
  const domains = ['', ...labels.map((_, i) => labels.slice(i).join('.')).filter((d) => d.includes('.'))];
  for (const name of analyticsCookieNames(document.cookie)) {
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=.${domain}` : ''}`;
    }
  }
}

/**
 * GA4 and Microsoft Clarity. They load only after the visitor presses "Allow"
 * in the cookie notice (`app/components/ConsentNotice.tsx`).
 *
 * `analyticsGate` in `lib/consent.ts` holds the rule. A visitor who said yes on
 * an earlier visit gets the scripts on the first scroll, tap, key or mouse
 * move: together they are about 200 KB, and the wait keeps them out of LCP and
 * TBT. A visitor who says no, or who does not answer, is not counted.
 */
export function DeferredAnalytics({
  measurementId,
  clarityId,
}: {
  measurementId?: string;
  clarityId?: string;
}) {
  useEffect(() => {
    // The IDs go into script addresses, so their shapes are checked first.
    const ga = validSiteId('ga_measurement_id', measurementId);
    const clarity = validSiteId('clarity_project_id', clarityId);
    if (!ga && !clarity) return;

    const start = () => {
      if (ga) startGoogleAnalytics(ga);
      if (clarity) startClarity(clarity);
      loaded = true;
    };
    const stop = () => {
      if (ga) stopGoogleAnalytics(ga);
      if (clarity) stopClarity();
      forgetCookies();
    };
    return analyticsGate(window, readConsent, start, stop);
  }, [measurementId, clarityId]);

  return null;
}
