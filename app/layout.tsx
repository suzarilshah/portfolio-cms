import type { Metadata } from "next";
import localFont from 'next/font/local';
import './globals.css';
import { siteSummary } from '@/lib/summary';
import { getBadges, getLastModified, getSettings, getVisibleContent } from '@/lib/site-data';
import { StructuredData } from '@/components/StructuredData';
import { DeferredAnalytics } from '@/lib/analytics';
import { validSiteId } from '@/lib/seo/site-ids';
import { SITE_URL, PERSON } from '@/lib/site';
import BackgroundPattern from "./components/BackgroundPattern";
import OfflineIndicator from "./components/OfflineIndicator";
import ConsentNotice from "./components/ConsentNotice";

const inter = localFont({
  src: '../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  weight: '100 900',
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = localFont({
  src: '../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2',
  variable: '--font-jetbrains',
  display: 'swap',
  weight: '100 800',
});

// Public pages are cached at the edge and refreshed every five minutes. A CMS
// save drops the cached copy at once (lib/publish.ts), so this only bounds how
// stale a change made directly in the database can be.
export const revalidate = 300;

// Search-engine ownership tokens. A settings column wins if one exists; the
// env vars mean no migration is needed to verify Bing, Yandex or Google.
function verificationTokens(settings: Record<string, any>) {
  const google = settings.google_verification || process.env.GOOGLE_SITE_VERIFICATION;
  const bing = settings.bing_verification || process.env.BING_SITE_VERIFICATION;
  const yandex = settings.yandex_verification || process.env.YANDEX_SITE_VERIFICATION;
  return {
    google: google || undefined,
    yandex: yandex || undefined,
    other: bing ? { 'msvalidate.01': bing } : undefined,
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const [settings, content] = await Promise.all([getSettings(), getVisibleContent()]);
  // The saved texts first, then the saved identity. No role is written here: it
  // would stay on the page after the owner changes jobs.
  const identity = settings.identity ?? {};
  const role = [identity.job_title, identity.employer].filter(Boolean).join(' at ');
  const title = settings.seo_title || [PERSON.name, role].filter(Boolean).join(' | ');
  const description = siteSummary(settings, content);
  const keywords = settings.seo_keywords?.split(',').map((k: string) => k.trim()).filter(Boolean);

  // One picture for each app: the card that app/opengraph-image.tsx draws. X once
  // got the saved "OG image" (a square logo) while the other apps got the card.
  const ogImage = `${SITE_URL}/opengraph-image`;

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: title,
      template: `%s | ${title?.split('|')[0]?.trim() || 'Muhammad Suzaril Shah'}`
    },
    description,
    keywords,
    authors: [{ name: PERSON.name, url: SITE_URL }],
    creator: PERSON.name,
    publisher: PERSON.name,
    icons: settings.favicon_url ? {
      icon: settings.favicon_url,
      shortcut: settings.favicon_url,
      apple: settings.favicon_url
    } : undefined,
    openGraph: {
      title,
      description,
      url: SITE_URL,
      siteName: PERSON.name,
      locale: 'en_US',
      type: 'profile',
      firstName: 'Muhammad Suzaril',
      lastName: 'Shah',
      username: 'suzarilshah',
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      creator: PERSON.twitter,
      site: PERSON.twitter,
      images: [ogImage],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    verification: verificationTokens(settings),
    alternates: {
      canonical: SITE_URL,
      // Points agents at the markdown rendering of this page.
      types: {
        'text/markdown': `${SITE_URL}/llms-full.txt`,
        'application/rss+xml': `${SITE_URL}/feed.xml`,
        'application/json': `${SITE_URL}/resume.json`,
      },
    },
    category: 'technology',
    classification: 'Cloud Computing, DevOps, Software Engineering',
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [settings, content, lastModified, badges] = await Promise.all([
    getSettings(),
    getVisibleContent(),
    getLastModified(),
    getBadges(),
  ]);
  const accent = settings?.accent_color || 'primary';
  const pattern = settings?.background_pattern || 'dots';
  // Only the live site counts visitors: not a local run, not a Vercel preview.
  const counts =
    process.env.NODE_ENV === 'production' && (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'production');
  // The IDs go into script addresses, so their shapes are checked here. A wrong
  // shape counts as not set, and then the cookie notice does not name that tool.
  const gaId = counts
    ? validSiteId('ga_measurement_id', settings?.ga_measurement_id || process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID)
    : '';
  const clarityId = counts
    ? validSiteId('clarity_project_id', settings?.clarity_project_id || process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID)
    : '';
  // Read by CSS only: it shows "Cookie settings" in the footer.
  const consent = gaId || clarityId ? 'ask' : undefined;

  return (
    <html lang="en" className="scroll-smooth" data-accent={accent} data-consent={consent} suppressHydrationWarning>
      <body className={`${inter.variable} ${jetbrainsMono.variable} font-sans antialiased relative min-h-screen`} suppressHydrationWarning>
        {/* SEO Structured Data & Analytics (client-safe in body) */}
        <StructuredData
          profilePhotoUrl={settings.profile_photo_url}
          identity={settings.identity}
          credentials={content.hero?.credentials}
          content={content}
          badges={content.awards ? badges : null}
          description={siteSummary(settings, content)}
          dateModified={lastModified?.toISOString()}
        />
        <DeferredAnalytics measurementId={gaId} clarityId={clarityId} />
        {/* Sections fade in from script. Without script they must still show. */}
        <noscript>
          <style>{`[style*="opacity:0"]{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        {/* Cookie notice. Nothing in the server HTML: it shows after load. It is
            first in the page so that a keyboard or a screen reader finds it first. */}
        <ConsentNotice analytics={!!gaId} recording={!!clarityId} />
        {/* Global Background Pattern */}
        <BackgroundPattern pattern={pattern} />

        {/* Offline Connection Indicator */}
        <OfflineIndicator />

        {children}
      </body>
    </html>
  );
}
