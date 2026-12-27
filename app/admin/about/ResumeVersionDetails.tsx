'use client';

import { Plus, Trash2 } from 'lucide-react';
import { Button, Field, Label, Meta, TagInput, Textarea } from '../components/ui';
import { RESUME_TARGET_LIMITS, type ResumePick, type SavedResumeTarget } from '@/lib/content/about';

const PICKS: { key: ResumePick; label: string; hint: string; unset: string }[] = [
  { key: 'projects', label: 'Projects to show', hint: 'A part of the title is enough.', unset: 'Not set. The PDF shows each project.' },
  { key: 'talks', label: 'Talks to show', hint: 'A part of the title of an event in Community.', unset: 'Not set. The PDF shows no talks.' },
  { key: 'publications', label: 'Publications to show', hint: 'A part of the title. An older article is possible too.', unset: 'Not set. The PDF shows the papers and the newest articles.' },
  { key: 'awards', label: 'Awards to show', hint: 'A part of the title is enough.', unset: 'Not set. The PDF shows each award.' },
  { key: 'links', label: 'Profile links to show', hint: 'A part of the address: linkedin.com. The email and this site always show.', unset: 'Not set. The PDF shows each profile.' },
];

/**
 * What one resume version says about each job, and what it shows.
 *
 * `companies` are the jobs in the Experience section. The version can only
 * choose from them: a job that is not there never reaches the PDF.
 */
export default function ResumeVersionDetails({
  target,
  companies,
  onChange,
}: {
  target: SavedResumeTarget;
  /** Null: not loaded, so nothing can be said about a name that does not match. */
  companies: string[] | null;
  onChange: (patch: Partial<SavedResumeTarget>) => void;
}) {
  const jobs = target.experience ?? [];
  const setJob = (index: number, patch: { company?: string; bullets?: string[] }) =>
    onChange({ experience: jobs.map((job, at) => (at === index ? { ...job, ...patch } : job)) });
  const free = (companies ?? []).filter((company) => !jobs.some((job) => job.company === company));

  return (
    <details className="group">
      <summary className="cursor-pointer text-[13px] font-medium text-[var(--text)]">Experience and sections in this PDF</summary>
      <div className="mt-4 space-y-5">
        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <Label>Experience for this role</Label>
            <Button
              disabled={free.length === 0 || jobs.length >= RESUME_TARGET_LIMITS.roles}
              onClick={() => onChange({ experience: [...jobs, { company: free[0], bullets: [] }] })}
            >
              <Plus size={14} />
              Add a job
            </Button>
          </div>
          <p className="mb-3 text-[13px] leading-normal text-[var(--muted)]">
            {jobs.length === 0
              ? 'Not set. The PDF shows each job with the text from Experience.'
              : 'Only these jobs show, newest first. The title and the dates come from Experience.'}
          </p>
          <ul className="space-y-4">
            {jobs.map((job, index) => {
              const known = !companies || companies.includes(job.company ?? '');
              return (
                <li key={index} className="space-y-2 border-t border-[var(--line)] pt-3">
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Job ${index + 1}`}
                      className="studio-input min-w-0 flex-1"
                      value={job.company ?? ''}
                      onChange={(e) => setJob(index, { company: e.target.value })}
                    >
                      {(companies ?? []).filter((company) => company === job.company || free.includes(company)).map((company) => (
                        <option key={company}>{company}</option>
                      ))}
                      {!(companies ?? []).includes(job.company ?? '') && <option>{job.company}</option>}
                    </select>
                    <Button
                      variant="ghost"
                      aria-label={`Leave out ${job.company}`}
                      onClick={() => {
                        const left = jobs.filter((_, at) => at !== index);
                        onChange({ experience: left.length ? left : undefined });
                      }}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                  {!known && <Meta className="text-[var(--danger)]">This company is not in Experience, so the job does not show.</Meta>}
                  <Textarea
                    rows={5}
                    aria-label={`Points for ${job.company}`}
                    placeholder="One point on each line. Start with a verb."
                    value={(job.bullets ?? []).join('\n')}
                    onChange={(e) => setJob(index, { bullets: e.target.value.split('\n') })}
                  />
                  <Meta>
                    {(job.bullets ?? []).filter((bullet) => bullet.trim()).length}/{RESUME_TARGET_LIMITS.bullets} points, each max{' '}
                    {RESUME_TARGET_LIMITS.bullet} characters
                  </Meta>
                </li>
              );
            })}
          </ul>
        </div>

        {PICKS.map(({ key, label, hint, unset }) => {
          const value = target[key];
          return (
            <Field key={key} label={label} hint={hint}>
              <TagInput
                values={value ?? []}
                max={RESUME_TARGET_LIMITS.picks}
                maxLength={RESUME_TARGET_LIMITS.pick}
                onChange={(next) => onChange({ [key]: next })}
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <Meta>{value === undefined ? unset : value.length === 0 ? 'Empty. The PDF leaves this out.' : 'Only these show.'}</Meta>
                {value === undefined ? (
                  <Button onClick={() => onChange({ [key]: [] })}>Leave out</Button>
                ) : (
                  <Button onClick={() => onChange({ [key]: undefined })}>Do not choose</Button>
                )}
              </div>
            </Field>
          );
        })}
      </div>
    </details>
  );
}
