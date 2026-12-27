import { tailorResume } from '@/lib/resume-tailor';
import type { ResumeTarget, ResumeView } from '@/lib/resume-view';

const plainUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
/**
 * "2024–2025" → "2024 - 2025": a plain hyphen is the form every parser reads.
 * A hyphen inside one date, such as "2024-01", stays as it is.
 */
const plainDates = (period: string) =>
  period.replace(/\s*[–—]\s*|\s+-\s+/g, ' - ').replace(/(\d{4})-(?=[A-Za-z])/g, '$1 - ');
const joined = (parts: string[], separator: string) => parts.filter(Boolean).join(separator);

/**
 * The PDF of /resume, made for applicant tracking systems (ATS).
 *
 * An ATS reads the text of the file in source order and looks for standard
 * headings. So this is one column, with plain headings, no icons, a system
 * font, and addresses written out. It is only on paper: `.ats-resume` in
 * globals.css hides it on screen.
 *
 * `target` changes the summary and the order of skills and certifications.
 * The facts are the same in each version.
 */
export default function AtsResume({
  resume,
  target,
  siteUrl,
}: {
  resume: ResumeView;
  target?: ResumeTarget | null;
  siteUrl: string;
}) {
  const version = tailorResume(resume, target);
  const contact = [
    resume.locality && { text: resume.locality },
    resume.email && { text: resume.email, href: `mailto:${resume.email}` },
    { text: plainUrl(siteUrl), href: siteUrl },
    ...resume.profiles.map((profile) => ({ text: plainUrl(profile.url), href: profile.url })),
  ].filter(Boolean) as { text: string; href?: string }[];

  return (
    <div className="ats-resume">
      <p className="ats-name">{resume.name}</p>
      {resume.role && <p className="ats-role">{resume.role}</p>}
      {resume.credentials.length > 0 && <p className="ats-credentials">{resume.credentials.join(' | ')}</p>}
      <p className="ats-contact">
        {contact.map((item, index) => (
          <span key={item.text}>
            {index > 0 && ' | '}
            {item.href ? <a href={item.href}>{item.text}</a> : item.text}
          </span>
        ))}
      </p>

      {version.summary && (
        <section>
          <h2>Summary</h2>
          <p className="ats-body">{version.summary}</p>
        </section>
      )}

      {version.skills.length > 0 && (
        <section>
          <h2>Skills</h2>
          <p className="ats-body">{version.skills.join(', ')}</p>
        </section>
      )}

      {resume.experience.length > 0 && (
        <section>
          <h2>Experience</h2>
          {resume.experience.map((role, index) => (
            <div key={index} className="ats-entry">
              <h3>{role.role}</h3>
              <p className="ats-meta">
                {joined([joined([role.company, role.location], ', '), plainDates(role.period)], ' | ')}
              </p>
              {role.description && <p className="ats-body">{role.description}</p>}
            </div>
          ))}
        </section>
      )}

      {resume.education.length > 0 && (
        <section>
          <h2>Education</h2>
          {resume.education.map((item, index) => (
            <div key={index} className="ats-entry">
              <h3>{item.degree}</h3>
              <p className="ats-meta">
                {joined([item.place.replace(/ · /g, ', '), plainDates(item.period)], ' | ')}
              </p>
            </div>
          ))}
        </section>
      )}

      {resume.certifications.length > 0 && (
        <section>
          <h2>Certifications</h2>
          {version.certifications.first.length > 0 && (
            <ul>
              {version.certifications.first.map((item, index) => (
                <li key={index}>{joined([item.name, item.issuer], ' - ')}</li>
              ))}
            </ul>
          )}
          {version.certifications.rest.length > 0 && (
            <p className="ats-body">
              {version.certifications.first.length > 0 && 'Other certifications: '}
              {version.certifications.rest.map((item) => joined([item.name, item.issuer], ' - ')).join('; ')}
            </p>
          )}
        </section>
      )}

      {resume.projects.length > 0 && (
        <section>
          <h2>Projects</h2>
          {resume.projects.map((project) => (
            <div key={project.path} className="ats-entry">
              <h3>{joined([project.title, project.year], ', ')}</h3>
              {project.tagline && <p className="ats-body">{project.tagline}</p>}
              <p className="ats-meta">
                <a href={`${siteUrl}${project.path}`}>{plainUrl(`${siteUrl}${project.path}`)}</a>
              </p>
            </div>
          ))}
        </section>
      )}

      {resume.publications.length > 0 && (
        <section>
          <h2>Publications</h2>
          <ul>
            {resume.publications.map((item, index) => (
              <li key={index}>{joined([item.title, item.publisher, item.year], ', ')}</li>
            ))}
          </ul>
        </section>
      )}

      {resume.awards.length > 0 && (
        <section>
          <h2>Awards</h2>
          <ul>
            {resume.awards.map((item, index) => (
              <li key={index}>{joined([item.title, item.detail], ' - ')}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
