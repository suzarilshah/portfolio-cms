import {
  Award,
  Blocks,
  Cloud,
  Code2,
  Container,
  Database,
  Terminal,
  Workflow,
} from 'lucide-react';
import { SectionHeading } from '@/components/layout/SectionFrame';

/** Icons cannot round-trip through JSON, so content stores a key. */
export const SKILL_ICONS = {
  cloud: Cloud,
  container: Container,
  blocks: Blocks,
  workflow: Workflow,
  code: Code2,
  database: Database,
  terminal: Terminal,
  award: Award,
} as const;

export type SkillIcon = keyof typeof SKILL_ICONS;
export const SKILL_COLORS = ['primary', 'indigo', 'violet', 'emerald'] as const;
export type SkillColor = (typeof SKILL_COLORS)[number];

export interface SkillCategory {
  title: string;
  icon: SkillIcon;
  color: SkillColor;
  skills: string[];
}

export interface SkillsContent {
  eyebrow: string;
  heading: string;
  intro: string;
  categories: SkillCategory[];
}

/**
 * The values this section shipped with while it was hardcoded. They are the
 * fallback, so an empty or missing `skills` row renders exactly what it did
 * before the section became editable.
 */
export const DEFAULT_SKILLS: SkillsContent = {
  eyebrow: 'Technical Expertise',
  heading: 'Skills & Technologies',
  intro:
    'Comprehensive expertise across cloud platforms, DevOps tools, and modern infrastructure technologies',
  categories: [
    {
      title: 'Cloud Platforms',
      icon: 'cloud',
      color: 'primary',
      skills: [
        'Microsoft Azure',
        'Azure AI & OpenAI',
        'Azure Machine Learning',
        'AWS',
        'Google Cloud Platform',
        'Azure IoT Hub',
        'Azure DevOps',
      ],
    },
    {
      title: 'Container & Orchestration',
      icon: 'container',
      color: 'indigo',
      skills: ['Kubernetes', 'Docker', 'Docker Compose', 'Helm', 'Container Registry', 'Service Mesh'],
    },
    {
      title: 'Infrastructure as Code',
      icon: 'blocks',
      color: 'violet',
      skills: ['Terraform', 'ARM Templates', 'Bicep', 'CloudFormation', 'Ansible', 'Pulumi'],
    },
    {
      title: 'CI/CD & DevOps',
      icon: 'workflow',
      color: 'emerald',
      skills: [
        'Azure Pipelines',
        'GitHub Actions',
        'GitLab CI/CD',
        'Jenkins',
        'ArgoCD',
        'GitOps',
        'Continuous Deployment',
      ],
    },
    {
      title: 'Programming & Scripting',
      icon: 'code',
      color: 'primary',
      skills: ['Python', 'TypeScript', 'JavaScript', 'Bash/Shell', 'PowerShell', 'Go', 'Node.js'],
    },
    {
      title: 'Databases & Storage',
      icon: 'database',
      color: 'indigo',
      skills: ['PostgreSQL', 'MongoDB', 'Redis', 'Cosmos DB', 'SQL Server', 'MySQL'],
    },
    {
      title: 'Monitoring & Observability',
      icon: 'terminal',
      color: 'violet',
      skills: [
        'Azure Monitor',
        'Prometheus',
        'Grafana',
        'ELK Stack',
        'Application Insights',
        'Datadog',
        'New Relic',
      ],
    },
    {
      title: 'Certifications & Recognition',
      icon: 'award',
      color: 'emerald',
      skills: [
        'Microsoft MVP (AI & Azure)',
        'Docker Captain',
        'Windows Insider MVP',
        'Gold Student Ambassador',
        'Azure Certified',
        'Kubernetes Expert',
      ],
    },
  ],
};

const ICON_COLORS: Record<SkillColor, string> = {
  primary: 'text-accent',
  indigo: 'text-indigo-700',
  violet: 'text-violet-700',
  emerald: 'text-emerald-700',
};

export default function SkillsMatrix({ content }: { content?: Partial<SkillsContent> | null }) {
  const data: SkillsContent = {
    ...DEFAULT_SKILLS,
    ...(content || {}),
    categories: content?.categories?.length ? content.categories : DEFAULT_SKILLS.categories,
  };

  return (
    <section id="skills" className="river py-12 sm:py-16">
      <SectionHeading title={data.heading} eyebrow={data.eyebrow} standfirst={data.intro} />
      <ul className="border-b border-rule">
        {data.categories.map((category, index) => {
          const Icon = SKILL_ICONS[category.icon] || Cloud;
          return (
            <li
              key={`${category.title}-${index}`}
              className="grid gap-x-6 gap-y-1 border-t border-rule py-5 md:grid-cols-[19rem_minmax(0,1fr)]"
            >
              <h3 className="flex items-start gap-3 font-semibold text-ink">
                <Icon size={20} className={`mt-0.5 shrink-0 ${ICON_COLORS[category.color] || ICON_COLORS.primary}`} aria-hidden />
                {category.title}
              </h3>
              <p className="max-w-[65ch] text-pretty">{(category.skills || []).join(', ')}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
