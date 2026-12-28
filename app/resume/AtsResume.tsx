import type { TailoredResume } from '@/lib/resume-tailor';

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
 * `resume` is one finished version from `tailorResume`. This file only draws it.
 */
export default function AtsResume({ resume, siteUrl }: { resume: TailoredResume; siteUrl: string }) {
  const { certifications } = resume;
  const links = [
    { text: plainUrl(siteUrl), href: siteUrl },
    ...resume.profiles.map((profile) => ({ text: plainUrl(profile.url), href: profile.url })),
  ];

  return (
    <div className="ats-resume">
      <p className="ats-name">{resume.name}</p>
      {resume.headline && <p className="ats-role">{resume.headline}</p>}
      {resume.credentials.length > 0 && <p className="ats-credentials">{resume.credentials.join(' | ')}</p>}
      {/* The place and the address each have a line: a parser that reads a
          line as one field then gets one fact, not five joined by a symbol. */}
      {resume.locality && <p className="ats-contact">{resume.locality}</p>}
      {resume.email && (
        <p className="ats-contact">
          {'Email: '}
          <a href={`mailto:${resume.email}`}>{resume.email}</a>
        </p>
      )}
      <p className="ats-contact">
        {links.map((item, index) => (
          <span key={item.text}>
            {index > 0 && ' | '}
            <a href={item.href}>{item.text}</a>
          </span>
        ))}
      </p>

      {resume.summary && (
        <section>
          <h2>Summary</h2>
          <p className="ats-body">{resume.summary}</p>
        </section>
      )}

      {resume.skills.length > 0 && (
        <section>
          <h2>Skills</h2>
          <p className="ats-body">{resume.skills.join(', ')}</p>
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
              {role.bullets.length > 0 ? (
                <ul>
                  {role.bullets.map((bullet, at) => (
                    <li key={at}>{bullet}</li>
                  ))}
                </ul>
              ) : (
                role.description && <p className="ats-body">{role.description}</p>
              )}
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

      {certifications.first.length > 0 && (
        <section>
          <h2>Certifications</h2>
          <ul>
            {certifications.first.map((item, index) => (
              <li key={index}>{joined([item.name, item.issuer], ' - ')}</li>
            ))}
          </ul>
          {certifications.rest.length > 0 && (
            <p className="ats-body">
              {'Other certifications: '}
              {certifications.rest.map((item) => joined([item.name, item.issuer], ' - ')).join('; ')}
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
              {project.technologies.length > 0 && (
                <p className="ats-body">Technologies: {project.technologies.join(', ')}</p>
              )}
              <p className="ats-meta">
                <a href={`${siteUrl}${project.path}`}>{plainUrl(`${siteUrl}${project.path}`)}</a>
              </p>
            </div>
          ))}
        </section>
      )}

      {resume.talks.length > 0 && (
        <section>
          <h2>Speaking</h2>
          <ul>
            {resume.talks.map((item, index) => (
              <li key={index}>{joined([joined([item.title, item.topic], ': '), item.venue, item.date], ', ')}</li>
            ))}
          </ul>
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
