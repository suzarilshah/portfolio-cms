import { Download } from 'lucide-react';
import { ListHeading, SectionHeading } from '@/components/layout/SectionFrame';
import Action from '@/components/public/Action';
import Fold from '@/components/public/Fold';
import Ledger from '@/components/public/Ledger';

// Default data structures
const defaultWorkExperience = [
  {
    company: 'Swift',
    role: 'Senior IT Systems & Customer Engineer',
    period: '2025 – Present',
    location: 'Kuala Lumpur, Malaysia',
    description: 'Leading the strategic architecture of enterprise IT systems and customer engineering solutions. Spearheading the adoption of scalable cloud infrastructures and ensuring 99.9% system reliability for critical banking operations.',
    tags: ['System Architecture', 'Enterprise Cloud', 'Strategic Leadership'],
    type: 'work'
  },
  {
    company: 'Swift',
    role: 'System Engineer',
    period: '2023 – 2024',
    location: 'Kuala Lumpur, Malaysia',
    description: 'Managed mission-critical infrastructure for global financial messaging services. Optimized deployment workflows reducing incident response time by 40%.',
    tags: ['Infrastructure', 'Deployment Optimization', 'High Availability'],
    type: 'work'
  },
  {
    company: 'Virtual Spirit',
    role: 'DevOps Engineer',
    period: '2023',
    location: 'Remote',
    description: 'Architected CI/CD pipelines enabling seamless delivery. Implemented containerization strategies that improved resource utilization by 60%.',
    tags: ['DevOps Architecture', 'CI/CD', 'Cloud Native'],
    type: 'work'
  },
  {
    company: 'Celcom Axiata',
    role: 'Cloud Engineer (Protege)',
    period: '2022 – 2023',
    location: 'Petaling Jaya',
    description: 'Executed large-scale cloud migration projects on Azure. Managed resource governance and compliance for telecommunications infrastructure.',
    tags: ['Azure Migration', 'Cloud Governance', 'Telecom Ops'],
    type: 'work'
  }
];

interface ExperienceItem {
  company: string;
  role: string;
  period: string;
  location: string;
  description: string;
  tags: string[];
  type: string;
  team_size?: string;
  budget?: string;
  methodologies?: string[];
  tools?: string[];
  key_achievements?: string[];
}

/** The facts that only a project management role has. */
function ProjectFacts({ item }: { item: ExperienceItem }) {
  const facts = [
    ['Team', item.team_size],
    ['Budget', item.budget],
    ['Method', item.methodologies?.join(', ')],
    ['Tools', item.tools?.join(', ')],
  ].filter(([, value]) => value);
  const achievements = (item.key_achievements ?? []).filter(Boolean);

  return (
    <>
      {facts.length > 0 && (
        <dl className="mt-3 grid gap-x-6 gap-y-1 text-note sm:grid-cols-[auto_minmax(0,1fr)]">
          {facts.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted">{label}</dt>
              <dd className="mb-1 text-ink sm:mb-0">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {achievements.length > 0 && (
        <ul className="mt-3 max-w-[65ch] list-disc space-y-1 pl-5 marker:text-rule-strong">
          {achievements.map((achievement) => (
            <li key={achievement}>{achievement}</li>
          ))}
        </ul>
      )}
    </>
  );
}

const roleRow = (item: ExperienceItem) => ({
  when: item.period,
  body: (
    <>
      <h3 className="text-pretty text-heading font-bold text-ink">{item.role}</h3>
      <p className="mb-2 mt-0.5">
        <span className="font-semibold text-ink">{item.company}</span>
        {item.location && <span className="text-muted">, {item.location}</span>}
      </p>
      {item.description && <Fold text={item.description} about={`${item.role}, ${item.company}`} />}
      <ProjectFacts item={item} />
    </>
  ),
  aside: item.tags?.length > 0 && <p className="mt-2 text-note text-muted lg:mt-0">{item.tags.join(', ')}</p>,
});

export default function ExperienceSection({ content, settings }: { content?: any; settings?: any }) {
  const work: ExperienceItem[] = content?.work_experience || content?.jobs || defaultWorkExperience;
  const projects: ExperienceItem[] = content?.project_management || [];
  // The switch keeps its old name in the database. It shows or hides this line.
  const focus: string[] =
    content?.show_typing_effect === false
      ? []
      : (content?.typing_phrases ?? []).map((phrase: string) => phrase.trim()).filter(Boolean);
  const resumeUrl = settings?.resume_url;

  return (
    <section id="experience" className="river py-12 sm:py-16">
      <SectionHeading
        title={content?.title || 'Experience'}
        standfirst={
          content?.subtitle || 'A track record of engineering excellence and leadership in high-stakes environments.'
        }
      />
      {focus.length > 0 && <p className="-mt-6 mb-10 max-w-[65ch] text-pretty text-muted">{focus.join(', ')}</p>}

      <Ledger items={work.map(roleRow)} noun="roles" />

      {projects.length > 0 && (
        <div className="mt-14">
          <ListHeading>Project management</ListHeading>
          <Ledger items={projects.map(roleRow)} noun="projects" />
        </div>
      )}

      {resumeUrl && (
        <div className="mt-8">
          <Action href={resumeUrl} icon={<Download size={18} aria-hidden />}>
            Download Resume
          </Action>
        </div>
      )}
    </section>
  );
}
