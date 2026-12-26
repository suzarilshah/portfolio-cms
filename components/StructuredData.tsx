import React from 'react';
import { LD_IDS, PERSON, SITE_URL } from '@/lib/site';
import { serializeJsonLd } from '@/lib/seo/json-ld';
import { activeCertifications } from '@/lib/badges';

// Sanitize string to prevent XSS
function sanitizeString(str: any): string {
  if (typeof str !== 'string') return '';
  return str
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*>?/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/<[^>]*>/g, '')
    .trim();
}

function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}

/** The identity facts JSON-LD asserts, as stored in site_settings.identity. */
export interface SiteIdentity {
  name?: string;
  job_title?: string;
  employer?: string;
  locality?: string;
  country?: string;
  same_as?: string[];
  description?: string;
  email?: string;
}

const FALLBACK_CREDENTIALS = [
  {
    '@type': 'EducationalOccupationalCredential',
    name: 'Microsoft MVP - AI & Azure',
    url: 'https://mvp.microsoft.com/en-us/PublicProfile/5005264',
    recognizedBy: { '@type': 'Organization', name: 'Microsoft' },
  },
  {
    '@type': 'EducationalOccupationalCredential',
    name: 'Docker Captain',
    url: 'https://www.docker.com/captains/muhammad-suzaril-shah/',
    recognizedBy: { '@type': 'Organization', name: 'Docker Inc.' },
  },
];

interface StructuredDataProps {
  profilePhotoUrl?: string;
  /** From the CMS. Anything unset falls back to lib/site.ts. */
  identity?: SiteIdentity | null;
  /** Hero credentials, reused so the page and its JSON-LD claim the same things. */
  credentials?: { label?: string; issuer?: string; url?: string }[] | null;
  /** Credly badges, for certifications. */
  badges?: { title?: unknown }[] | null;
  description?: string;
  /** ISO date of the most recent content change, for ProfilePage.dateModified. */
  dateModified?: string;
}

/**
 * One linked graph rather than four unrelated blobs: ProfilePage → Person,
 * WebSite → publisher Person, all sharing `@id`s. ProfilePage is the type
 * Google documents for a personal profile site and is what feeds the
 * knowledge panel for name searches.
 *
 * Removed on purpose:
 *  - WebSite.SearchAction pointed at `/?q=`, which the site does not
 *    implement. Advertising a search box that does nothing is a policy issue.
 *  - BreadcrumbList of `#fragment` URLs. Breadcrumbs describe a page
 *    hierarchy; a single page has none, and Google ignores fragments.
 *  - ProfessionalService is a LocalBusiness subtype and is expected to carry
 *    a street address; without one it only generated warnings. Its expertise
 *    list is folded into Person.knowsAbout.
 */
/**
 * CMS profiles first, then the ones in code the CMS does not list.
 * `linkedin.com/in/x` and `www.linkedin.com/in/x/` are the same profile.
 */
export function mergeProfiles(cms: unknown): string[] {
  const seen = new Set<string>();
  return [...(Array.isArray(cms) ? cms : []), ...PERSON.sameAs].filter((url): url is string => {
    if (typeof url !== 'string' || !/^https?:\/\//.test(url)) return false;
    const key = url
      .toLowerCase()
      .replace(/^https?:\/\/(www\.)?/, '')
      .replace(/^twitter\.com/, 'x.com')
      .replace(/\/+$/, '');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function StructuredData({
  profilePhotoUrl,
  identity,
  credentials,
  badges,
  description,
  dateModified,
}: StructuredDataProps) {
  const image = profilePhotoUrl && /^https?:\/\//.test(profilePhotoUrl) ? profilePhotoUrl : undefined;

  const name = sanitizeString(identity?.name) || PERSON.name;
  const employer = sanitizeString(identity?.employer) || 'Swift';
  const credentialSchema = (Array.isArray(credentials) ? credentials : [])
    .filter((credential) => credential?.label)
    .map((credential) => ({
      '@type': 'EducationalOccupationalCredential',
      name: sanitizeString(credential.label),
      ...(credential.url ? { url: credential.url } : {}),
      ...(credential.issuer
        ? { recognizedBy: { '@type': 'Organization', name: sanitizeString(credential.issuer) } }
        : {}),
    }));

  // From the verified Credly badges, so an expired certification drops out of
  // the structured data when its badge says so.
  const certificationSchema = activeCertifications(badges)
    .slice(0, 12)
    .map(({ name: title, issuer }) => ({
      '@type': 'EducationalOccupationalCredential',
      credentialCategory: 'Certification',
      name: title,
      ...(issuer ? { recognizedBy: { '@type': 'Organization', name: issuer } } : {}),
    }));

  const person = {
    '@type': 'Person',
    '@id': LD_IDS.person,
    name,
    alternateName: PERSON.alternateNames,
    honorificPrefix: 'Ts.',
    url: SITE_URL,
    mainEntityOfPage: LD_IDS.profilePage,
    image,
    email: `mailto:${sanitizeString(identity?.email) || PERSON.email}`,
    jobTitle: sanitizeString(identity?.job_title) || 'Senior IT Systems & Customer Engineer',
    description:
      sanitizeString(identity?.description) ||
      'Microsoft AI MVP, Docker Captain and Professional Technologist (MBOT). Senior IT Systems & Customer Engineer at Swift and Head of IT at Yayasan Insan Prihatin, specialising in Azure cloud architecture, Kubernetes, DevOps, platform engineering and AI.',
    address: {
      '@type': 'PostalAddress',
      addressLocality: sanitizeString(identity?.locality) || 'Kuala Lumpur',
      addressCountry: sanitizeString(identity?.country) || 'MY',
    },
    nationality: { '@type': 'Country', name: 'Malaysia' },
    sameAs: mergeProfiles(identity?.same_as),
    worksFor: [
      employer === 'Swift'
        ? {
            '@type': 'Organization',
            name: 'Swift',
            url: 'https://www.swift.com',
            description: 'Global provider of secure financial messaging services',
          }
        : { '@type': 'Organization', name: employer },
      {
        '@type': 'NGO',
        name: 'Yayasan Insan Prihatin',
        url: 'https://www.insanprihatin.org',
      },
    ],
    alumniOf: [
      {
        '@type': 'CollegeOrUniversity',
        name: 'Universiti Kuala Lumpur',
        sameAs: 'https://www.unikl.edu.my',
      },
      {
        '@type': 'EducationalOrganization',
        name: 'German-Malaysian Institute',
      },
    ],
    knowsAbout: [
      'Microsoft Azure',
      'Azure Cloud Architecture',
      'Azure AI',
      'Azure OpenAI',
      'Generative AI',
      'Kubernetes',
      'Docker',
      'DevOps',
      'Platform Engineering',
      'Cloud Native',
      'Container Orchestration',
      'CI/CD',
      'Infrastructure as Code',
      'Terraform',
      'Amazon Web Services',
      'IoT Solutions',
      'Project Management',
      'Agile',
      'Python',
      'TypeScript',
      'Next.js',
    ],
    award: [
      'Microsoft AI & Azure MVP',
      'Docker Captain',
      'Windows Insider MVP (2023)',
      'Microsoft Gold Student Ambassador (2022)',
      'Imagine Cup Runner Up - Top 4 Asia (2022)',
      'ITEX Silver Medal (2021)',
    ],
    hasCredential: [
      ...(credentialSchema.length > 0 ? credentialSchema : FALLBACK_CREDENTIALS),
      ...certificationSchema,
    ],
  };

  const website = {
    '@type': 'WebSite',
    '@id': LD_IDS.website,
    url: SITE_URL,
    name: PERSON.name,
    alternateName: 'Suzaril Shah Portfolio',
    inLanguage: 'en',
    publisher: { '@id': LD_IDS.person },
    author: { '@id': LD_IDS.person },
  };

  const profilePage = {
    '@type': 'ProfilePage',
    '@id': LD_IDS.profilePage,
    url: SITE_URL,
    name: `${PERSON.name} — Portfolio`,
    description: description ? sanitizeString(description) : undefined,
    inLanguage: 'en',
    isPartOf: { '@id': LD_IDS.website },
    mainEntity: { '@id': LD_IDS.person },
    about: { '@id': LD_IDS.person },
    dateModified,
  };

  return <JsonLd data={{ '@context': 'https://schema.org', '@graph': [profilePage, person, website] }} />;
}
