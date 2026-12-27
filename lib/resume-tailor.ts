import type { ResumeTarget, ResumeView } from '@/lib/resume-view';

/** Certifications on their own line in the PDF when no version puts others first. */
export const ATS_CERTIFICATION_LINES = 8;

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * The parts of the PDF that change with the version. The facts stay the same:
 * the same roles, the same certifications, in a different order.
 */
export function tailorResume(resume: ResumeView, target?: ResumeTarget | null) {
  const wanted = target?.certifications ?? [];
  const rank = (name: string) => {
    const at = wanted.findIndex((part) => name.toLowerCase().includes(part.toLowerCase()));
    return at === -1 ? Infinity : at;
  };
  const ranked = resume.certifications.map((item, index) => ({ item, index, rank: rank(item.name) }));
  const first = wanted.length
    ? ranked.filter((entry) => entry.rank !== Infinity).sort((a, b) => a.rank - b.rank || a.index - b.index)
    : ranked.slice(0, ATS_CERTIFICATION_LINES);
  const taken = new Set(first.map((entry) => entry.index));
  const skills: string[] = [];
  for (const skill of [...(target?.skills ?? []), ...resume.skills]) if (!skills.some((item) => same(item, skill))) skills.push(skill);

  return {
    label: target?.label ?? '',
    summary: target?.summary || resume.summary,
    skills,
    certifications: {
      first: first.map((entry) => entry.item),
      rest: ranked.filter((entry) => !taken.has(entry.index)).map((entry) => entry.item),
    },
  };
}
