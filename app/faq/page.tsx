import type { Metadata } from 'next';
import TextLink from '@/components/public/TextLink';
import Footer from '../components/Footer';
import Navigation from '../components/Navigation';
import { buildFaq, faqJsonLd } from '@/lib/faq';
import { serializeJsonLd } from '@/lib/seo/json-ld';
import { LD_IDS, PERSON, SITE_URL } from '@/lib/site';
import { getBadges, getProjects, getSettings, getVisibleContent } from '@/lib/site-data';

export const revalidate = 300;

const URL = `${SITE_URL}/faq`;
const TITLE = 'Questions and answers';
const DESCRIPTION = `Short answers about ${PERSON.name}: current roles, certifications, projects, writing and how to book a session.`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL, types: { 'text/markdown': `${URL}.md` } },
  openGraph: { title: `${TITLE} | ${PERSON.name}`, description: DESCRIPTION, url: URL, type: 'website', images: ['/opengraph-image'] },
};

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
      <Navigation settings={settings} sectionBase="/" />
      <main id="content" className="river pb-20 pt-28 sm:pt-36">
        <h1 className="max-w-[17ch] text-balance text-display font-bold text-ink">{TITLE}</h1>

        <dl className="mt-12 border-b border-rule">
          {items.map(({ question, answer, link }) => (
            <div key={question} className="grid gap-x-12 gap-y-2 border-t border-rule py-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <dt className="max-w-[34ch] text-balance text-heading font-bold text-ink">{question}</dt>
              <dd>
                <p className="max-w-[65ch] text-pretty [overflow-wrap:anywhere]">{answer}</p>
                {link && (
                  <TextLink href={link.href} className="mt-1 inline-flex min-h-11 items-center font-semibold text-ink">
                    {link.label}
                  </TextLink>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </main>
      <Footer content={settings.footer} settings={settings} sectionBase="/" />
    </>
  );
}
