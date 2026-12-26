import ProjectsGrid from './ProjectsGrid';
import { getProjects } from '@/lib/site-data';

/**
 * Reads the visible projects on the server. With none, ProjectsGrid renders
 * nothing: an earlier version filled the gap with three invented case studies,
 * metrics included, which could have gone live on a failed query.
 */
export default async function ProjectsShowcaseWrapper({
  content,
  index,
}: {
  content?: any;
  index?: number;
}) {
  return (
    <ProjectsGrid
      projects={await getProjects()}
      eyebrow={content?.eyebrow}
      title={content?.title}
      description={content?.description}
      index={index}
    />
  );
}
