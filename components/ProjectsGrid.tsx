import Link from 'next/link';
import { Cloud, Code, Container, Cpu, Globe, Network, Server, Zap, type LucideIcon } from 'lucide-react';
import CmsImage from './CmsImage';
import { SectionHeading } from './layout/SectionFrame';
import { projectPath, type ProjectRow } from '@/lib/projects';

export type Project = ProjectRow;

/** The names the project editor offers. */
const ICONS: Record<string, LucideIcon> = { Cloud, Container, Cpu, Network, Zap, Server, Globe, Code };

/**
 * One project: a large picture, what it is, and a way to its own page.
 *
 * The figures are on that page and not here. A big number without a source is
 * the first thing a careful reader doubts, so it stands next to its story.
 */
function ProjectCard({ project }: { project: Project }) {
  const Icon = ICONS[project.icon_name ?? ''] ?? Code;
  const image = project.thumbnail_url || project.snapshot_url;
  const facts = [project.year, project.category].filter(Boolean).join(' · ');

  return (
    // The link in the title covers the card, so there is one target and one tab stop.
    <li className="group relative">
      <div className="relative aspect-[16/10] overflow-hidden rounded-media border border-rule bg-surface">
        {image ? (
          <CmsImage
            src={image}
            alt={`Screenshot of ${project.title}`}
            sizes="(min-width: 1184px) 540px, (min-width: 768px) 46vw, calc(100vw - 40px)"
            className="object-cover object-top"
          />
        ) : (
          <Icon size={32} className="absolute inset-0 m-auto text-muted" aria-hidden />
        )}
      </div>
      <h3 className="mt-5 text-heading font-bold text-ink">
        <Link
          href={projectPath(project)}
          className="underline decoration-transparent decoration-1 underline-offset-4 transition-colors duration-150 after:absolute after:inset-0 after:rounded-media group-hover:text-accent group-hover:decoration-accent"
        >
          {project.title}
        </Link>
      </h3>
      {project.tagline && <p className="mt-1.5 max-w-[52ch] text-pretty">{project.tagline}</p>}
      {facts && (
        <p className="mt-3 flex items-start gap-2 text-note text-muted">
          <Icon size={16} className="mt-0.5 shrink-0" aria-hidden />
          {facts}
        </p>
      )}
      {project.technologies.length > 0 && (
        <p className="mt-1 text-pretty text-note text-muted">{project.technologies.join(', ')}</p>
      )}
    </li>
  );
}

export default function ProjectsGrid({
  projects,
  eyebrow,
  title,
  description,
}: {
  projects: Project[];
  eyebrow?: string;
  title?: string;
  description?: string;
}) {
  if (projects.length === 0) return null;

  return (
    <section id="projects" className="river py-12 sm:py-16">
      <SectionHeading title={title || 'Selected work'} eyebrow={eyebrow} standfirst={description} />
      <ul className="grid gap-x-8 gap-y-14 md:grid-cols-[repeat(2,minmax(0,1fr))] lg:gap-x-12">
        {projects.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </ul>
    </section>
  );
}
