import type { Metadata } from "next";
import localFont from 'next/font/local';
import { StackProvider, StackTheme } from "@stackframe/stack";
import { stackServerApp } from "../stack";
import './globals.css';
import pool from '@/lib/db';
import { StructuredData } from '@/components/StructuredData';
import { GoogleAnalytics, MicrosoftClarity } from '@/lib/analytics';
import { SITE_URL, PERSON } from '@/lib/site';
import BackgroundPattern from "./components/BackgroundPattern";
import OfflineIndicator from "./components/OfflineIndicator";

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

async function getSettings() {
  try {
    const res = await pool.query('SELECT * FROM site_settings WHERE id = 1');
    return res.rows[0] || {};
  } catch (e) {
    return {};
  }
}

async function getLastModified(): Promise<string | undefined> {
  try {
    const res = await pool.query('SELECT MAX(updated_at) AS last FROM content_sections');
    const last = res.rows[0]?.last;
    return last ? new Date(last).toISOString() : undefined;
  } catch {
    return undefined;
  }
}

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
  const settings = await getSettings();
  
  const title = settings.seo_title || 'Muhammad Suzaril Shah | Azure Cloud Architect & Microsoft MVP';
  const description = settings.seo_description || 'Senior IT Systems Engineer at Swift. Microsoft MVP & Docker Captain specializing in Azure Cloud Architecture, Kubernetes, DevOps, Platform Engineering & IoT Solutions. Based in Kuala Lumpur, available worldwide.';
  const keywords = settings.seo_keywords
    ? settings.seo_keywords.split(',').map((k: string) => k.trim())
    : [
        'Muhammad Suzaril Shah',
        'Azure Cloud Architect',
        'Microsoft MVP',
        'Docker Captain',
        'Kubernetes Engineer',
        'DevOps Engineer Malaysia',
        'Platform Engineering',
        'Azure Solutions Architect',
        'Cloud Native Engineer',
        'DevOps Advocate',
        'Kubernetes Consultant',
        'Azure AI Specialist',
        'IoT Cloud Solutions',
        'Infrastructure as Code',
        'CI/CD Pipeline',
        'Container Orchestration',
        'Azure OpenAI',
        'Terraform',
        'Docker Kubernetes',
        'Cloud Migration Expert',
        'Technical Speaker',
        'Community Leader',
        'Swift Engineer',
        'Kuala Lumpur',
        'Southeast Asia DevOps',
      ];
  
  // Default OpenGraph Image or fallback
  const ogImage = settings.seo_og_image || `${SITE_URL}/opengraph-image`;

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
      types: { 'text/markdown': `${SITE_URL}/llms-full.txt` },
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
  const settings = await getSettings();
  const accent = settings?.accent_color || 'primary';
  const pattern = settings?.background_pattern || 'dots';
  const gaId = settings?.ga_measurement_id || process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const clarityId = settings?.clarity_project_id || process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID;
  const dateModified = await getLastModified();

  return (
    <html lang="en" className="scroll-smooth" data-accent={accent} suppressHydrationWarning>
      <body className={`${inter.variable} ${jetbrainsMono.variable} font-sans antialiased relative min-h-screen`} suppressHydrationWarning>
        {/* SEO Structured Data & Analytics (client-safe in body) */}
        <StructuredData
          profilePhotoUrl={settings.profile_photo_url}
          description={settings.seo_description}
          dateModified={dateModified}
        />
        <GoogleAnalytics measurementId={gaId} />
        <MicrosoftClarity projectId={clarityId} />
        {/* Global Background Pattern */}
        <BackgroundPattern pattern={pattern} />

        {/* Offline Connection Indicator */}
        <OfflineIndicator />

        <StackProvider app={stackServerApp}>
          <StackTheme>
            {children}
          </StackTheme>
        </StackProvider>
      </body>
    </html>
  );
}
