import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import Footer from '@/app/components/Footer';
import CmsImage from '@/components/CmsImage';
import { copyrightYear } from '@/lib/dates';
import { findProject, projectPath, projectSlug } from '@/lib/projects';
import { serializeJsonLd } from '@/lib/seo/json-ld';
import { projectJsonLd } from '@/lib/seo/project';
import { PERSON, SITE_URL } from '@/lib/site';
import { getProjects, getSettings, getVisibleContent } from '@/lib/site-data';

export const revalidate = 300;

/** No page for a project while its section is hidden. */
async function visibleProjects() {
  const [content, projects] = await Promise.all([getVisibleContent(), getProjects()]);
  return content.projects ? projects : [];
}

export async function generateStaticParams() {
  return (await visibleProjects()).map((project) => ({ slug: projectSlug(project) }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = findProject(await visibleProjects(), (await params).slug);
  if (!project) return { title: 'Page not found', robots: { index: false } };

  const url = SITE_URL + projectPath(project);
  const description = project.tagline || project.challenge?.slice(0, 160) || `A project by ${PERSON.name}.`;
  const image = project.thumbnail_url || project.snapshot_url;
  return {
    title: project.title,
    description,
    keywords: project.technologies,
    alternates: { canonical: url },
    openGraph: {
      title: `${project.title} | ${PERSON.name}`,
      description,
      url,
      type: 'article',
      images: image ? [{ url: image, alt: `Screenshot of ${project.title}` }] : ['/opengraph-image'],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${project.title} | ${PERSON.name}`,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

function Story({ title, text }: { title: string; text: string | null }) {
  if (!text?.trim()) return null;
  return (
    <section>
      <h2 className="font-display text-2xl font-semibold tracking-[-0.01em] text-slate-900 md:text-3xl">{title}</h2>
      <p className="mt-4 max-w-[65ch] whitespace-pre-line text-pretty text-base leading-relaxed text-slate-600 md:text-lg">
        {text}
      </p>
    </section>
  );
}

/**
 * One project, for a reader who came from a search or a shared link. It wears
 * the same clothes as /faq: the back link, the display heading and the rules.
 */
export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const [projects, settings] = await Promise.all([visibleProjects(), getSettings()]);
  const project = findProject(projects, slug);
  if (!project) notFound();
  if (slug !== projectSlug(project)) permanentRedirect(projectPath(project));

  const image = project.thumbnail_url || project.snapshot_url;
  const live = project.project_url || project.link;
  const others = projects.filter((other) => other.id !== project.id);
  const facts = [
    ['Year', project.year],
    ['Area', project.category],
    ['Built with', project.technologies.join(', ')],
  ].filter(([, value]) => value);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(projectJsonLd(project)) }}
      />
      <main className="river min-h-screen pb-20 pt-10 sm:pb-24 sm:pt-14">
        <Link
          href="/#projects"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-primary-700"
        >
          <ArrowLeft size={16} aria-hidden />
          {PERSON.name}
        </Link>

        <h1 className="mt-8 text-balance font-display text-4xl font-bold leading-[1.1] tracking-[-0.02em] text-slate-900 [overflow-wrap:anywhere] md:text-6xl">
          {project.title}
        </h1>
        {project.tagline && (
          <p className="mt-5 max-w-[52ch] text-pretty text-lg font-light leading-relaxed text-slate-600 md:text-xl">
            {project.tagline}
          </p>
        )}
        {live && (
          <a
            href={live}
            target="_blank"
            rel="noopener noreferrer"
            className="group mt-8 inline-flex min-h-11 items-center gap-3 rounded-full bg-slate-900 px-7 py-3 font-medium text-white shadow-lg transition-all duration-300 hover:bg-primary-600 hover:shadow-primary-500/25"
          >
            {`Open ${project.title}`}
            <ArrowUpRight size={18} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
          </a>
        )}

        {image && (
          <div className="relative mt-12 aspect-[16/9] overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-sm">
            <CmsImage
              src={image}
              alt={`Screenshot of ${project.title}`}
              sizes="(min-width: 1184px) 1104px, calc(100vw - 40px)"
              className="object-contain"
              priority
            />
          </div>
        )}

        <div className="mt-14 grid gap-14 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-14 lg:col-span-8">
            <Story title="The problem" text={project.challenge} />
            <Story title="What I built" text={project.solution} />
            {project.impact.length > 0 && (
              <section>
                <h2 className="font-display text-2xl font-semibold tracking-[-0.01em] text-slate-900 md:text-3xl">Results</h2>
                <dl className="mt-4 border-t border-slate-900/10">
                  {project.impact.map(({ metric, value }) => (
                    <div
                      key={metric}
                      className="grid gap-x-6 border-b border-slate-900/10 py-4 sm:grid-cols-[8.5rem_minmax(0,1fr)]"
                    >
                      <dt className="text-pretty text-slate-600 sm:order-last">{metric}</dt>
                      <dd className="font-display text-lg font-bold tabular-nums text-primary-700">{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </div>

          {facts.length > 0 && (
            <dl className="content-start space-y-5 lg:col-span-4">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600">{label}</dt>
                  <dd className="mt-1 text-pretty text-slate-900">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {others.length > 0 && (
          <nav aria-label="Other projects" className="mt-20 border-t border-slate-900/10 pt-8">
            <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-slate-900">Other work</h2>
            <ul className="mt-4 space-y-4">
              {others.map((other) => (
                <li key={other.id}>
                  <Link
                    href={projectPath(other)}
                    className="inline-flex min-h-11 items-center gap-1.5 font-medium text-primary-700 underline-offset-4 hover:underline"
                  >
                    {other.title}
                    <ArrowUpRight size={14} aria-hidden />
                  </Link>
                  {other.tagline && (
                    <p className="max-w-[65ch] text-pretty text-base leading-relaxed text-slate-600">{other.tagline}</p>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        )}
      </main>
      <Footer content={settings.footer} settings={settings} sectionBase="/" year={copyrightYear()} />
    </>
  );
}
