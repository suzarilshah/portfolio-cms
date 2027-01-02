'use client';

import { useEffect, useRef, useState } from 'react';
import SectionEditor from '../components/SectionEditor';
import ResumeVersionDetails from './ResumeVersionDetails';
import { Button, Field, Input, Label, Meta, TagInput, Textarea } from '../components/ui';
import { Plus, Trash2 } from 'lucide-react';
import {
  ABOUT_BENEFIT_LIMITS,
  ABOUT_INTEREST_ICONS,
  DEFAULT_INTEREST_ICON,
  RESUME_SUMMARY_MAX,
  RESUME_TARGET_LIMITS,
  type SavedResumeTarget,
} from '@/lib/content/about';
import { allRoles } from '@/lib/faq';
import { DEFAULT_ABOUT, type AboutContent } from '@/app/components/AboutSection';

const defaultAbout: AboutContent = {
  eyebrow: DEFAULT_ABOUT.eyebrow,
  heading: DEFAULT_ABOUT.heading,
  // Not '': the page shows this text for a biography that was never saved,
  // and a field that starts empty would clear it on the first save.
  bio: DEFAULT_ABOUT.bio,
  skills: DEFAULT_ABOUT.skills,
  benefits: DEFAULT_ABOUT.benefits,
  quote: DEFAULT_ABOUT.quote,
  interests: DEFAULT_ABOUT.interests,
};

export default function AboutPage() {
  // One key for each resume version. A card holds half-typed text, so a key made
  // from the position would give that text to the next card after a removal.
  const targetKeys = useRef<number[]>([]);
  const nextKey = useRef(0);
  // The jobs that a resume version can show. They are in another section.
  const [companies, setCompanies] = useState<string[] | null>(null);

  useEffect(() => {
    fetch('/api/cms/sections?key=experience')
      .then((response) => (response.ok ? response.json() : null))
      .then((row) => {
        if (!row?.content) return;
        const names = allRoles({ experience: row.content }).map((role) => String(role?.company ?? '').trim());
        setCompanies([...new Set(names.filter(Boolean))]);
      })
      .catch(() => {});
  }, []);

  return (
    <SectionEditor<AboutContent>
      sectionKey="about"
      title="About"
      description="Who you are, in your own register."
      defaultContent={defaultAbout}
      renderForm={(content, onChange) => {
        const interests = content.interests ?? [];
        const benefits = content.benefits ?? [];
        const setBenefit = (index: number, patch: { title?: string; text?: string }) =>
          onChange({ ...content, benefits: benefits.map((item, i) => (i === index ? { ...item, ...patch } : item)) });
        const targets = content.resume_targets ?? [];
        while (targetKeys.current.length < targets.length) targetKeys.current.push(nextKey.current++);
        const setTarget = (index: number, patch: Partial<SavedResumeTarget>) =>
          onChange({
            ...content,
            resume_targets: targets.map((target, at) => (at === index ? { ...target, ...patch } : target)),
          });

        return (
          <div className="space-y-7">
            <div className="grid gap-5 sm:grid-cols-[140px_minmax(0,1fr)]">
              <Field label="Eyebrow">
                <Input
                  value={content.eyebrow || ''}
                  onChange={(e) => onChange({ ...content, eyebrow: e.target.value })}
                />
              </Field>
              <Field label="Heading">
                <Input
                  value={content.heading || ''}
                  onChange={(e) => onChange({ ...content, heading: e.target.value })}
                />
              </Field>
            </div>

            <Field
              label="Biography"
              hint="Leave a blank line between paragraphs. The first one is set larger, so make it carry the point."
            >
              <Textarea
                rows={10}
                value={content.bio || ''}
                onChange={(e) => onChange({ ...content, bio: e.target.value })}
              />
            </Field>

            <Field
              label="Resume summary"
              hint="The text under your name on /resume. Say what you are responsible for, in two to four sentences."
            >
              <Textarea
                rows={4}
                maxLength={RESUME_SUMMARY_MAX}
                value={content.resume_summary ?? ''}
                onChange={(e) => onChange({ ...content, resume_summary: e.target.value })}
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <Meta>
                  {content.resume_summary === undefined
                    ? 'Not set. The resume page shows the biography.'
                    : content.resume_summary.trim() === ''
                      ? 'Empty. The resume page shows no summary.'
                      : `${content.resume_summary.length}/${RESUME_SUMMARY_MAX}`}
                </Meta>
                {content.resume_summary !== undefined && (
                  <Button
                    onClick={() => {
                      const { resume_summary: _cleared, ...rest } = content;
                      onChange(rest);
                    }}
                  >
                    Use the biography
                  </Button>
                )}
              </div>
            </Field>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Label>Resume versions</Label>
                  <Meta>
                    {targets.length}/{RESUME_TARGET_LIMITS.versions}
                  </Meta>
                </div>
                <Button
                  onClick={() =>
                    onChange({
                      ...content,
                      resume_targets: [...targets, { label: '', summary: '', skills: [], certifications: [] }],
                    })
                  }
                  disabled={targets.length >= RESUME_TARGET_LIMITS.versions}
                >
                  <Plus size={14} />
                  Add
                </Button>
              </div>
              <p className="mb-3 text-[13px] leading-normal text-[var(--muted)]">
                One version of the PDF for each role you apply for. &ldquo;Save as PDF&rdquo; on /resume
                asks which one to print, and the page can show the parts for one role. Write only what is true:
                the title and the dates of a job, and the names of certifications, always come from this site.
              </p>

              {targets.length === 0 ? (
                <p className="rounded-[var(--r-field)] bg-[var(--sunken)] px-4 py-5 text-center text-[13px] text-[var(--muted)]">
                  No versions. &ldquo;Save as PDF&rdquo; prints the general resume and asks nothing.
                </p>
              ) : (
                <ul className="space-y-3">
                  {targets.map((target, index) => (
                    <li key={targetKeys.current[index]} className="space-y-4 rounded-[var(--r-field)] bg-[var(--sunken)] p-4">
                      <div className="flex items-end gap-2">
                        <div className="min-w-0 flex-1">
                          <Field label="Target role">
                            <Input
                              maxLength={RESUME_TARGET_LIMITS.label}
                              placeholder="Cloud Solution Architect"
                              value={target.label ?? ''}
                              onChange={(e) => setTarget(index, { label: e.target.value })}
                            />
                          </Field>
                        </div>
                        <Button
                          aria-label={`Remove the version ${target.label || index + 1}`}
                          onClick={() => {
                            targetKeys.current.splice(index, 1);
                            onChange({ ...content, resume_targets: targets.filter((_, at) => at !== index) });
                          }}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                      <Field label="Headline" hint="The line under your name. Empty: your current job title.">
                        <Input
                          maxLength={RESUME_TARGET_LIMITS.headline}
                          placeholder="Cloud Solution Architecture | AWS, Google Cloud and Azure"
                          value={target.headline ?? ''}
                          onChange={(e) => setTarget(index, { headline: e.target.value })}
                        />
                      </Field>
                      <Field
                        label="Summary for this role"
                        hint="Empty: this version uses the resume summary above."
                      >
                        <Textarea
                          rows={4}
                          maxLength={RESUME_SUMMARY_MAX}
                          value={target.summary ?? ''}
                          onChange={(e) => setTarget(index, { summary: e.target.value })}
                        />
                        <Meta>
                          {(target.summary ?? '').length}/{RESUME_SUMMARY_MAX}
                        </Meta>
                      </Field>
                      <Field
                        label="Skills to show"
                        hint="Use the words of the job advert, and only skills you have. Empty: your general skills."
                      >
                        <TagInput
                          values={target.skills ?? []}
                          max={RESUME_TARGET_LIMITS.skills}
                          maxLength={RESUME_TARGET_LIMITS.skill}
                          onChange={(skills) => setTarget(index, { skills })}
                        />
                      </Field>
                      <Field
                        label="Certifications to show"
                        hint="A part of the name is enough: PMP, Solutions Architect. Only certifications you hold show. Empty: all of them."
                      >
                        <TagInput
                          values={target.certifications ?? []}
                          max={RESUME_TARGET_LIMITS.certifications}
                          maxLength={RESUME_TARGET_LIMITS.certification}
                          onChange={(certifications) => setTarget(index, { certifications })}
                        />
                      </Field>
                      <ResumeVersionDetails
                        target={target}
                        companies={companies}
                        onChange={(patch) => setTarget(index, patch)}
                      />
                      {!(target.label ?? '').trim() && <Meta>A version with no role name is not saved.</Meta>}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <Field
              label="What you work with"
              hint="Press Enter after each. These render as the chips under your bio."
            >
              <TagInput
                values={content.skills ?? []}
                max={20}
                onChange={(skills) => onChange({ ...content, skills })}
              />
            </Field>

            <div className="space-y-4 rounded-[var(--r-field)] bg-[var(--sunken)] p-4">
              <Label>Pull quote</Label>
              <Field label="Quote">
                <Input
                  value={content.quote?.text || ''}
                  onChange={(e) =>
                    onChange({ ...content, quote: { ...content.quote, text: e.target.value } })
                  }
                />
              </Field>
              <Field label="Attribution or translation">
                <Input
                  value={content.quote?.attribution || ''}
                  onChange={(e) =>
                    onChange({
                      ...content,
                      quote: { ...content.quote, attribution: e.target.value },
                    })
                  }
                />
              </Field>
              <Meta>Leave the quote empty to hide it entirely.</Meta>
            </div>

            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Label>What you get</Label>
                  <Meta>
                    {benefits.length}/{ABOUT_BENEFIT_LIMITS.items}
                  </Meta>
                </div>
                <Button
                  onClick={() => onChange({ ...content, benefits: [...benefits, { title: '', text: '' }] })}
                  disabled={benefits.length >= ABOUT_BENEFIT_LIMITS.items}
                >
                  <Plus size={14} />
                  Add
                </Button>
              </div>

              {benefits.length === 0 ? (
                <p className="rounded-[var(--r-field)] bg-[var(--sunken)] px-4 py-5 text-center text-[13px] text-[var(--muted)]">
                  Nothing listed. The block will be hidden.
                </p>
              ) : (
                <ul className="space-y-3">
                  {benefits.map((benefit, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <div className="min-w-0 flex-1 space-y-2">
                        <Input
                          value={benefit.title || ''}
                          aria-label={`Benefit ${index + 1}, claim`}
                          placeholder="One engineer for three clouds."
                          maxLength={ABOUT_BENEFIT_LIMITS.title}
                          onChange={(e) => setBenefit(index, { title: e.target.value })}
                        />
                        <Textarea
                          value={benefit.text || ''}
                          aria-label={`Benefit ${index + 1}, the fact behind it`}
                          placeholder="The fact that proves the claim."
                          rows={2}
                          maxLength={ABOUT_BENEFIT_LIMITS.text}
                          onChange={(e) => setBenefit(index, { text: e.target.value })}
                        />
                      </div>
                      <Button
                        variant="ghost"
                        aria-label={`Remove benefit ${index + 1}`}
                        onClick={() => onChange({ ...content, benefits: benefits.filter((_, i) => i !== index) })}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <Meta>A short claim in bold, then the fact that proves it. It shows above the skills.</Meta>
            </div>

            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Label>Outside work</Label>
                  <Meta>{interests.length}/6</Meta>
                </div>
                <Button
                  onClick={() =>
                    onChange({
                      ...content,
                      interests: [...interests, { icon: DEFAULT_INTEREST_ICON, label: '' }],
                    })
                  }
                  disabled={interests.length >= 6}
                >
                  <Plus size={14} />
                  Add
                </Button>
              </div>

              {interests.length === 0 ? (
                <p className="rounded-[var(--r-field)] bg-[var(--sunken)] px-4 py-5 text-center text-[13px] text-[var(--muted)]">
                  Nothing listed. The section will be hidden.
                </p>
              ) : (
                <ul className="space-y-2">
                  {interests.map((interest, index) => (
                    <li key={index} className="flex items-center gap-2">
                      {/* The icon list is the same one the renderer looks up,
                          so an unrenderable choice is not offerable. */}
                      <select
                        className="studio-input w-[150px] shrink-0"
                        value={interest.icon || DEFAULT_INTEREST_ICON}
                        onChange={(e) =>
                          onChange({
                            ...content,
                            interests: interests.map((item, i) =>
                              i === index ? { ...item, icon: e.target.value } : item
                            ),
                          })
                        }
                      >
                        {ABOUT_INTEREST_ICONS.map((icon) => (
                          <option key={icon} value={icon}>
                            {icon}
                          </option>
                        ))}
                      </select>
                      <Input
                        value={interest.label || ''}
                        placeholder="Gaming"
                        onChange={(e) =>
                          onChange({
                            ...content,
                            interests: interests.map((item, i) =>
                              i === index ? { ...item, label: e.target.value } : item
                            ),
                          })
                        }
                      />
                      <Button
                        variant="ghost"
                        aria-label={`Remove ${interest.label || 'interest'}`}
                        onClick={() =>
                          onChange({
                            ...content,
                            interests: interests.filter((_, i) => i !== index),
                          })
                        }
                      >
                        <Trash2 size={14} />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        );
      }}
    />
  );
}
