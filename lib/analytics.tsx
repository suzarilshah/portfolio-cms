'use client';

import Script from 'next/script';

interface AnalyticsProps {
  measurementId?: string;
}

// IDs come from the CMS settings table and are interpolated into inline
// scripts, so they are checked against their documented shapes first.
const GA_ID = /^G-[A-Z0-9]{4,20}$/i;
const CLARITY_ID = /^[a-z0-9]{6,20}$/i;

export function GoogleAnalytics({ measurementId }: AnalyticsProps) {
  if (!measurementId || !GA_ID.test(measurementId)) {
    return null;
  }

  return (
    <>
      <Script
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
      />
      <Script
        id="google-analytics"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${measurementId}', {
              page_path: window.location.pathname,
              anonymize_ip: true,
            });
          `,
        }}
      />
    </>
  );
}

/**
 * Microsoft Clarity: session heatmaps, plus the Bing-side signal Microsoft
 * uses alongside Bing Webmaster Tools. Project ID from clarity.microsoft.com
 * → Settings → Setup.
 */
export function MicrosoftClarity({ projectId }: { projectId?: string }) {
  if (!projectId || !CLARITY_ID.test(projectId)) {
    return null;
  }

  return (
    <Script
      id="microsoft-clarity"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{
        __html: `
          (function(c,l,a,r,i,t,y){
            c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
            t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
            y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
          })(window, document, "clarity", "script", "${projectId}");
        `,
      }}
    />
  );
}

// Event tracking helpers
export const trackEvent = (eventName: string, eventParams?: Record<string, any>) => {
  if (typeof window !== 'undefined' && (window as any).gtag) {
    (window as any).gtag('event', eventName, eventParams);
  }
};

export const trackPageView = (url: string) => {
  if (typeof window !== 'undefined' && (window as any).gtag) {
    (window as any).gtag('config', process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID, {
      page_path: url,
    });
  }
};

// Common event tracking functions
export const events = {
  downloadResume: () => trackEvent('download_resume', { category: 'engagement' }),
  viewProject: (projectName: string) => trackEvent('view_project', { project_name: projectName }),
  contactFormSubmit: () => trackEvent('contact_form_submit', { category: 'conversion' }),
  socialLinkClick: (platform: string) => trackEvent('social_link_click', { platform }),
  sectionView: (section: string) => trackEvent('section_view', { section_name: section }),
  bookingClick: () => trackEvent('booking_click', { category: 'conversion' }),
};
