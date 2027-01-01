import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import Footer from '../components/Footer';
import { copyrightYear } from '@/lib/dates';
import { buildFaq, faqJsonLd } from '@/lib/faq';
import { serializeJsonLd } from '@/lib/seo/json-ld';
import { loadShareWords, shareTags } from '@/lib/share-meta';
import { LD_IDS, PERSON, SITE_URL } from '@/lib/site';
import { getBadges, getProjects, getSettings, getVisibleContent } from '@/lib/site-data';

export const revalidate = 300;

const URL = `${SITE_URL}/faq`;
const TITLE = 'Questions and answers';
const DESCRIPTION = `Short answers about ${PERSON.name}: current roles, certifications, projects, writing and how to book a session.`;

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: URL, types: { 'text/markdown': `${URL}.md` } },
    ...shareTags({
      words: await loadShareWords(),
      title: `${TITLE} | ${PERSON.name}`,
      description: DESCRIPTION,
      url: URL,
      type: 'website',
    }),
  };
}

export default async function FaqPage() {
  const [settings, content, projects, badges] = await Promise.all([
    getSettings(),
    getVisibleContent(),
    getProjects(),
    getBadges(),
  ]);
  const items = buildFaq({ settings, content, projects, badges });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd(items, URL, LD_IDS.person)) }}
      />
      <main className="river min-h-screen pb-20 pt-10 sm:pb-24 sm:pt-14">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-primary-700"
        >
          <ArrowLeft size={16} aria-hidden />
          {PERSON.name}
        </Link>

        <h1 className="mt-8 max-w-[18ch] text-balance font-display text-4xl font-bold leading-[1.1] tracking-[-0.02em] text-slate-900 md:text-6xl">
          {TITLE}
        </h1>

        <dl className="mt-12 border-t border-slate-900/10 sm:mt-16">
          {items.map(({ question, answer, link }) => (
            <div
              key={question}
              className="grid gap-3 border-b border-slate-900/10 py-8 lg:grid-cols-12 lg:gap-12 lg:py-10"
            >
              <dt className="text-balance font-display text-xl font-semibold leading-snug tracking-[-0.01em] text-slate-900 lg:col-span-5">
                {question}
              </dt>
              <dd className="lg:col-span-7">
                <p className="max-w-[65ch] text-pretty text-base leading-relaxed text-slate-600 [overflow-wrap:anywhere]">
                  {answer}
                </p>
                {link && (
                  <a
                    href={link.href}
                    className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary-700 underline-offset-4 hover:underline"
                  >
                    {link.label}
                    <ArrowUpRight size={14} aria-hidden />
                  </a>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </main>
      <Footer content={settings.footer} settings={settings} sectionBase="/" year={copyrightYear()} />
    </>
  );
}
