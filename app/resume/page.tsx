import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import Footer from '../components/Footer';
import PrintButton from './PrintButton';
import { RESUME_URL, buildResumeView, resumeJsonLd } from '@/lib/resume-view';
import { serializeJsonLd } from '@/lib/seo/json-ld';
import { SITE_URL } from '@/lib/site';
import { getBadges, getLastModified, getProjects, getSettings, getVisibleContent } from '@/lib/site-data';

export const revalidate = 300;

const TITLE = 'Resume';
const ADDRESS = RESUME_URL.replace(/^https?:\/\/(www\.)?/, '');

async function view() {
  const [settings, content, projects, badges] = await Promise.all([
    getSettings(),
    getVisibleContent(),
    getProjects(),
    getBadges(),
  ]);
  return { settings, resume: buildResumeView({ settings, content, projects, badges }) };
}

export async function generateMetadata(): Promise<Metadata> {
  const { resume } = await view();
  const description = `Resume of ${resume.name}${resume.role ? `, ${resume.role}` : ''}. Experience, certifications, projects and education on one page, with a PDF version.`;
  return {
    title: TITLE,
    description,
    alternates: { canonical: RESUME_URL, types: { 'application/json': `${SITE_URL}/resume.json` } },
    openGraph: {
      title: `${TITLE} | ${resume.name}`,
      description,
      url: RESUME_URL,
      type: 'profile',
      images: ['/opengraph-image'],
    },
  };
}

const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600';
const textLink = `font-medium text-slate-900 underline decoration-slate-300 underline-offset-4 transition-colors hover:text-primary-700 hover:decoration-primary-600 ${focusRing}`;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-[13px] font-semibold tracking-[0.02em] text-slate-600">{title}</h2>
      {children}
    </section>
  );
}

/** A dated row: the date in a narrow column, the entry beside it. */
function Row({ when, children }: { when: string; children: ReactNode }) {
  return (
    <li className="grid break-inside-avoid gap-x-4 gap-y-0.5 border-b border-slate-200 py-3.5 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
      <p className="pt-0.5 text-sm tabular-nums text-slate-600">{when}</p>
      <div className="min-w-0">{children}</div>
    </li>
  );
}

const rowTitle = 'font-semibold leading-snug text-slate-900 [overflow-wrap:anywhere]';
const rowDetail = 'text-[15px] leading-normal text-slate-600 [overflow-wrap:anywhere]';
const plainRow = 'border-b border-slate-200 py-2 text-[15px] leading-normal text-slate-900 [overflow-wrap:anywhere]';

/**
 * The resume: the same CMS content as the home page, as one plain page that a
 * reader can send and bookmark. The PDF comes from PrintButton. The home page links here from its
 * "Resume" button. It wears the quiet sub-page look of /faq and /work.
 */
export default async function ResumePage() {
  const [{ settings, resume }, lastModified] = await Promise.all([view(), getLastModified()]);
  const contact = [
    { label: resume.email, url: `mailto:${resume.email}` },
    ...resume.profiles,
  ].filter((item) => item.label);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(resumeJsonLd(resume.name, lastModified?.toISOString())) }}
      />
      <main className="river min-h-screen pb-20 pt-6 sm:pb-24 sm:pt-10 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-5">
          <Link
            href="/"
            className={`inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-900 transition-colors hover:border-slate-300 hover:bg-slate-50 ${focusRing}`}
          >
            <ArrowLeft size={16} aria-hidden />
            Full site
          </Link>
          <PrintButton
            name={resume.name}
            versions={resume.targets.map(({ id, label }) => ({ id, label }))}
            siteUrl={SITE_URL}
          />
        </div>

        <header className="mt-8 sm:mt-10">
          <h1 className="text-balance font-display text-[clamp(1.75rem,4vw+0.5rem,2.75rem)] font-bold leading-[1.1] tracking-[-0.025em] text-slate-900 [overflow-wrap:anywhere]">
            {resume.name}
          </h1>
          {resume.role && <p className="mt-2 text-lg leading-snug text-slate-700">{resume.role}</p>}
          {resume.facts.length > 0 && (
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{resume.facts.join(' · ')}</p>
          )}
          {contact.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-x-5 text-[15px]">
              {contact.map((item) => (
                <li key={item.url}>
                  <a href={item.url} className={`inline-flex min-h-11 items-center ${textLink}`}>
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
          {resume.summary && (
            <p className="mt-4 max-w-[70ch] whitespace-pre-line text-pretty text-base leading-relaxed text-slate-600">
              {resume.summary}
            </p>
          )}
        </header>

        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:gap-12">
          <div className="space-y-10">
            {resume.experience.length > 0 && (
              <Section title="Experience">
                <ul className="border-t border-slate-200">
                  {resume.experience.map((role, index) => (
                    <Row key={index} when={role.period}>
                      <h3 className={rowTitle}>{role.role}</h3>
                      {role.place && <p className={rowDetail}>{role.place}</p>}
                      {role.description && (
                        <p className="mt-2 max-w-[65ch] text-pretty text-[15px] leading-relaxed text-slate-600">
                          {role.description}
                        </p>
                      )}
                    </Row>
                  ))}
                </ul>
              </Section>
            )}

            {resume.projects.length > 0 && (
              <Section title="Projects">
                <ul className="border-t border-slate-200">
                  {resume.projects.map((project) => (
                    <Row key={project.path} when={project.year}>
                      <h3 className={rowTitle}>
                        <Link href={project.path} className={`-my-1 inline-block py-1 ${textLink}`}>
                          {project.title}
                        </Link>
                      </h3>
                      {project.tagline && <p className={`mt-1 ${rowDetail}`}>{project.tagline}</p>}
                    </Row>
                  ))}
                </ul>
              </Section>
            )}

            {resume.education.length > 0 && (
              <Section title="Education">
                <ul className="border-t border-slate-200">
                  {resume.education.map((item, index) => (
                    <Row key={index} when={item.period}>
                      <h3 className={rowTitle}>{item.degree}</h3>
                      {item.place && <p className={rowDetail}>{item.place}</p>}
                    </Row>
                  ))}
                </ul>
              </Section>
            )}

            {resume.publications.length > 0 && (
              <Section title="Publications">
                <ul className="border-t border-slate-200">
                  {resume.publications.map((item, index) => (
                    <Row key={index} when={item.year}>
                      <h3 className={rowTitle}>
                        {item.url ? (
                          <a href={item.url} className={`-my-1 inline-block py-1 ${textLink}`}>
                            {item.title}
                          </a>
                        ) : (
                          item.title
                        )}
                      </h3>
                      {item.publisher && <p className={`mt-1 ${rowDetail}`}>{item.publisher}</p>}
                    </Row>
                  ))}
                </ul>
                {resume.moreArticles > 0 && (
                  <p className="mt-1 text-[15px]">
                    <Link href="/#publications" className={`inline-flex min-h-11 items-center ${textLink}`}>
                      {resume.moreArticles} more {resume.moreArticles === 1 ? 'article' : 'articles'} on the full site
                    </Link>
                  </p>
                )}
              </Section>
            )}
          </div>

          <div className="space-y-10">
            {resume.skills.length > 0 && (
              <Section title="Skills">
                <p className="border-y border-slate-200 py-3 text-[15px] leading-relaxed text-slate-900">
                  {resume.skills.join(', ')}
                </p>
              </Section>
            )}

            {resume.awards.length > 0 && (
              <Section title="Awards">
                <ul className="border-t border-slate-200">
                  {resume.awards.map((item, index) => (
                    <li key={index} className={plainRow}>
                      {item.title}
                      {item.detail && <span className="text-slate-600"> · {item.detail}</span>}
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {resume.certifications.length > 0 && (
              <Section title="Certifications">
                <ul className="border-t border-slate-200">
                  {resume.certifications.map((item, index) =>
                    item.url ? (
                      <li key={index} className="border-b border-slate-200">
                        <a
                          href={item.url}
                          className={`group block py-2 text-[15px] leading-normal text-slate-900 [overflow-wrap:anywhere] ${focusRing}`}
                        >
                          <span className="underline decoration-transparent underline-offset-4 transition-colors group-hover:text-primary-700 group-hover:decoration-primary-600">
                            {item.name}
                          </span>
                          {item.issuer && <span className="text-slate-600"> · {item.issuer}</span>}
                        </a>
                      </li>
                    ) : (
                      <li key={index} className={plainRow}>
                        {item.name}
                        {item.issuer && <span className="text-slate-600"> · {item.issuer}</span>}
                      </li>
                    )
                  )}
                </ul>
              </Section>
            )}
          </div>
        </div>
      </main>
      {/* Paper without the "Save as PDF" button, for example Ctrl+P. */}
      <div className="hidden print:block">
        <p className="text-lg font-semibold">{resume.name}</p>
        {resume.role && <p>{resume.role}</p>}
        <p className="mt-4">
          To get this resume as a PDF, open {ADDRESS} and select &ldquo;Save as PDF&rdquo;.
        </p>
      </div>
      <div className="print:hidden">
        <Footer content={settings.footer} settings={settings} sectionBase="/" />
      </div>
    </>
  );
}
