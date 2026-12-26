import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import Footer from '@/app/components/Footer';
import Navigation from '@/app/components/Navigation';
import CmsImage from '@/components/CmsImage';
import Action from '@/components/public/Action';
import TextLink from '@/components/public/TextLink';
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
      <h2 className="text-title font-bold text-ink">{title}</h2>
      <p className="mt-4 max-w-[65ch] whitespace-pre-line text-pretty text-lead">{text}</p>
    </section>
  );
}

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
      <Navigation settings={settings} sectionBase="/" />
      <main id="content" className="river pb-20 pt-28 sm:pt-36">
        <Link
          href="/#projects"
          className="inline-flex min-h-11 items-center gap-2 font-semibold text-ink transition-colors duration-150 hover:text-accent"
        >
          <ArrowLeft size={18} aria-hidden />
          All work
        </Link>

        <h1 className="mt-4 text-display font-bold text-ink [overflow-wrap:anywhere]">{project.title}</h1>
        {project.tagline && <p className="mt-5 max-w-[52ch] text-pretty text-lead">{project.tagline}</p>}
        {live && (
          <div className="mt-8">
            <Action href={live} look="primary" icon={<ArrowUpRight size={18} aria-hidden />}>
              {`Open ${project.title}`}
            </Action>
          </div>
        )}

        {image && (
          <div className="relative mt-12 aspect-[16/9] overflow-hidden rounded-media border border-rule bg-surface">
            <CmsImage
              src={image}
              alt={`Screenshot of ${project.title}`}
              sizes="(min-width: 1184px) 1104px, calc(100vw - 40px)"
              className="object-contain"
              priority
            />
          </div>
        )}

        <div className="mt-14 grid gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] lg:gap-20">
          <div className="space-y-14">
            <Story title="The problem" text={project.challenge} />
            <Story title="What I built" text={project.solution} />
            {project.impact.length > 0 && (
              <section>
                <h2 className="text-title font-bold text-ink">Results</h2>
                <dl className="mt-4 border-b border-rule">
                  {project.impact.map(({ metric, value }) => (
                    <div
                      key={metric}
                      className="grid gap-x-6 border-t border-rule py-3.5 sm:grid-cols-[8.5rem_minmax(0,1fr)]"
                    >
                      <dt className="text-pretty sm:order-last">{metric}</dt>
                      <dd className="font-bold tabular-nums text-ink">{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </div>

          {facts.length > 0 && (
            <dl className="content-start space-y-5">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-note text-muted">{label}</dt>
                  <dd className="mt-0.5 text-pretty text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {others.length > 0 && (
          <nav aria-label="Other projects" className="mt-20 border-t border-rule pt-8">
            <h2 className="text-heading font-bold text-ink">Other work</h2>
            <ul className="mt-4 space-y-3">
              {others.map((other) => (
                <li key={other.id}>
                  <TextLink href={projectPath(other)} className="font-semibold text-ink">
                    {other.title}
                  </TextLink>
                  {other.tagline && <p className="mt-0.5 max-w-[65ch] text-pretty">{other.tagline}</p>}
                </li>
              ))}
            </ul>
          </nav>
        )}
      </main>
      <Footer content={settings.footer} settings={settings} sectionBase="/" />
    </>
  );
}
