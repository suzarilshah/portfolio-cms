import React from 'react';
import { LD_IDS, PERSON, SITE_URL } from '@/lib/site';
import { serializeJsonLd } from '@/lib/seo/json-ld';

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

interface StructuredDataProps {
  profilePhotoUrl?: string;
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
export function StructuredData({ profilePhotoUrl, description, dateModified }: StructuredDataProps) {
  const image = profilePhotoUrl && /^https?:\/\//.test(profilePhotoUrl) ? profilePhotoUrl : undefined;

  const person = {
    '@type': 'Person',
    '@id': LD_IDS.person,
    name: PERSON.name,
    alternateName: PERSON.alternateNames,
    honorificPrefix: 'Ts.',
    url: SITE_URL,
    mainEntityOfPage: LD_IDS.profilePage,
    image,
    email: `mailto:${PERSON.email}`,
    jobTitle: 'Senior IT Systems & Customer Engineer',
    description:
      'Microsoft AI MVP, Docker Captain and Professional Technologist (MBOT). Senior IT Systems & Customer Engineer at Swift and Head of IT at Yayasan Insan Prihatin, specialising in Azure cloud architecture, Kubernetes, DevOps, platform engineering and AI.',
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Kuala Lumpur',
      addressCountry: 'MY',
    },
    nationality: { '@type': 'Country', name: 'Malaysia' },
    sameAs: PERSON.sameAs,
    worksFor: [
      {
        '@type': 'Organization',
        name: 'Swift',
        url: 'https://www.swift.com',
        description: 'Global provider of secure financial messaging services',
      },
      {
        '@type': 'NGO',
        name: 'Yayasan Insan Prihatin',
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
      {
        '@type': 'EducationalOccupationalCredential',
        credentialCategory: 'Award',
        name: 'Microsoft MVP - AI & Azure',
        url: 'https://mvp.microsoft.com/en-us/PublicProfile/5005264',
        recognizedBy: { '@type': 'Organization', name: 'Microsoft' },
      },
      {
        '@type': 'EducationalOccupationalCredential',
        credentialCategory: 'Recognition',
        name: 'Docker Captain',
        url: 'https://www.docker.com/captains/muhammad-suzaril-shah/',
        recognizedBy: { '@type': 'Organization', name: 'Docker Inc.' },
      },
      {
        '@type': 'EducationalOccupationalCredential',
        credentialCategory: 'Certification',
        name: 'Project Management Professional (PMP)',
        recognizedBy: { '@type': 'Organization', name: 'Project Management Institute' },
      },
      {
        '@type': 'EducationalOccupationalCredential',
        credentialCategory: 'Certification',
        name: 'Microsoft Certified: Azure Solutions Architect Expert',
        recognizedBy: { '@type': 'Organization', name: 'Microsoft' },
      },
      {
        '@type': 'EducationalOccupationalCredential',
        credentialCategory: 'Professional Registration',
        name: 'Professional Technologist (Ts.)',
        recognizedBy: { '@type': 'Organization', name: 'Malaysia Board of Technologists (MBOT)' },
      },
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

// Event Schema Generator for Community Section
export function EventSchema({ event }: { event: any }) {
  const eventSchema = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: sanitizeString(event.name),
    description: sanitizeString(event.description),
    startDate: event.startsAt,
    endDate: event.endsAt,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: event.isOnline
      ? 'https://schema.org/OnlineEventAttendanceMode'
      : 'https://schema.org/OfflineEventAttendanceMode',
    location: event.isOnline
      ? { '@type': 'VirtualLocation', url: event.url }
      : { '@type': 'Place', name: sanitizeString(event.location) },
    performer: { '@id': LD_IDS.person, '@type': 'Person', name: PERSON.name, url: SITE_URL },
    organizer: {
      '@type': 'Organization',
      name: sanitizeString(event.organizerName) || 'Event Organizer',
    },
  };

  return <JsonLd data={eventSchema} />;
}

// Article Schema Generator for Publications Section
export function ArticleSchema({ article }: { article: any }) {
  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'ScholarlyArticle',
    headline: sanitizeString(article.title),
    description: sanitizeString(article.description),
    url: article.url,
    datePublished: article.publishedDate,
    author: { '@id': LD_IDS.person, '@type': 'Person', name: PERSON.name, url: SITE_URL },
    publisher: {
      '@type': 'Organization',
      name: sanitizeString(article.publisher) || 'Publisher',
    },
    keywords: article.keywords?.map((k: any) => sanitizeString(k)).join(', '),
  };

  return <JsonLd data={articleSchema} />;
}
