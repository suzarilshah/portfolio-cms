import React from 'react';
import { entityProfiles, LD_IDS, PERSON, SITE_URL } from '@/lib/site';
import { serializeJsonLd } from '@/lib/seo/json-ld';
import { activeCertifications } from '@/lib/badges';
import { allRoles, isCurrent } from '@/lib/faq';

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

interface StructuredDataProps {
  profilePhotoUrl?: string;
  /** From the CMS. Anything unset falls back to lib/site.ts. */
  identity?: SiteIdentity | null;
  /** Hero credentials, reused so the page and its JSON-LD claim the same things. */
  credentials?: { label?: string; issuer?: string; url?: string }[] | null;
  /** Visible sections. Awards, schools, employers and skills come from them. */
  content?: Record<string, any> | null;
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
export function StructuredData({
  profilePhotoUrl,
  identity,
  credentials,
  content,
  badges,
  description,
  dateModified,
}: StructuredDataProps) {
  const image = profilePhotoUrl && /^https?:\/\//.test(profilePhotoUrl) ? profilePhotoUrl : undefined;

  const name = sanitizeString(identity?.name) || PERSON.name;
  // `??`, not `||`: a start value is for an identity that was never saved. A
  // job title, an employer or a place that the owner emptied is left out, so
  // the page does not claim a job that ended.
  const employer = sanitizeString(identity?.employer ?? 'Swift');
  const jobTitle = sanitizeString(identity?.job_title ?? 'Senior IT Systems & Customer Engineer');
  const locality = sanitizeString(identity?.locality ?? 'Kuala Lumpur');
  const country = sanitizeString(identity?.country ?? 'MY');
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

  const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);
  const unique = (names: unknown[]) => [...new Set(names.map(sanitizeString).filter(Boolean))];
  const organizations = (type: string, names: string[]) => names.map((orgName) => ({ '@type': type, name: orgName }));

  const employers = unique([employer, ...allRoles(content ?? {}).filter(isCurrent).map((role) => role.company)]);
  const schools = unique(list(content?.education?.items).map((item) => item.institution || item.school));
  const awards = unique(list(content?.awards?.items).map((item) => (item.year ? `${item.title} (${item.year})` : item.title)));
  const skills = unique([
    ...list(content?.about?.skills),
    ...list(content?.skills?.categories).flatMap((category) => list(category?.skills)),
  ]);

  const person = {
    '@type': 'Person',
    '@id': LD_IDS.person,
    name,
    alternateName: PERSON.alternateNames,
    honorificPrefix: 'Ts.',
    url: SITE_URL,
    mainEntityOfPage: LD_IDS.profilePage,
    // The resume is the second page about this person, and the one to quote.
    subjectOf: { '@id': LD_IDS.resumePage },
    image,
    email: `mailto:${sanitizeString(identity?.email) || PERSON.email}`,
    ...(jobTitle ? { jobTitle } : {}),
    description:
      sanitizeString(identity?.description) ||
      'Microsoft AI MVP, Docker Captain and Professional Technologist (MBOT). Senior IT Systems & Customer Engineer at Swift and Head of IT at Yayasan Insan Prihatin, specialising in Azure cloud architecture, Kubernetes, DevOps, platform engineering and AI.',
    ...(locality || country
      ? {
          address: {
            '@type': 'PostalAddress',
            ...(locality ? { addressLocality: locality } : {}),
            ...(country ? { addressCountry: country } : {}),
          },
        }
      : {}),
    nationality: { '@type': 'Country', name: 'Malaysia' },
    sameAs: entityProfiles(identity?.same_as),
    ...(employers.length ? { worksFor: organizations('Organization', employers) } : {}),
    ...(schools.length ? { alumniOf: organizations('EducationalOrganization', schools) } : {}),
    ...(skills.length ? { knowsAbout: skills } : {}),
    ...(awards.length ? { award: awards } : {}),
    // Saved credentials and verified badges only. No credential comes from
    // the code: one that the owner removed must not stay claimed here.
    ...(credentialSchema.length + certificationSchema.length
      ? { hasCredential: [...credentialSchema, ...certificationSchema] }
      : {}),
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
