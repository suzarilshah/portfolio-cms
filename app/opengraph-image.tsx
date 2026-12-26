import { ImageResponse } from 'next/og';
import { PERSON } from '@/lib/site';
import { getSettings, getVisibleContent } from '@/lib/site-data';

export const revalidate = 300;
export const alt = `${PERSON.name}, portfolio`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const PILLS = [
  { background: 'rgba(59, 130, 246, 0.2)', color: '#93c5fd', border: '1px solid rgba(59, 130, 246, 0.3)' },
  { background: 'rgba(139, 92, 246, 0.2)', color: '#c4b5fd', border: '1px solid rgba(139, 92, 246, 0.3)' },
  { background: 'rgba(16, 185, 129, 0.2)', color: '#6ee7b7', border: '1px solid rgba(16, 185, 129, 0.3)' },
];

/**
 * The picture that LinkedIn, X and chat apps show for a link to this site.
 *
 * The look is the first one this site had. Every word now comes from the CMS:
 * that version had a job title in the code, and it stayed wrong after the job
 * changed. A line with no saved text is left out.
 */
export default async function Image() {
  const [settings, content] = await Promise.all([getSettings(), getVisibleContent()]);
  const identity = settings.identity ?? {};
  const role = [identity.job_title, identity.employer].filter(Boolean).join(' at ');
  const credentials: string[] = (content.hero?.credentials ?? [])
    .map((credential: { label?: string }) => credential?.label?.trim())
    .filter(Boolean);
  // The phrases under the headline, less any that the top line already says.
  const phrases: string[] = (content.hero?.typing_phrases ?? [])
    .map((phrase: unknown) => (typeof phrase === 'string' ? phrase.trim() : ''))
    .filter((phrase: string) => phrase && !credentials.includes(phrase))
    .slice(0, 3);

  return new ImageResponse(
    (
      <div
        style={{
          fontSize: 64,
          background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 50%, #0f172a 100%)',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '60px',
          textAlign: 'center',
        }}
      >
        {/* Background pattern */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 0.1,
            backgroundImage:
              'radial-gradient(circle at 25% 25%, white 2%, transparent 2%), radial-gradient(circle at 75% 75%, white 2%, transparent 2%)',
            backgroundSize: '50px 50px',
          }}
        />

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
          {credentials.length > 0 && (
            <span
              style={{
                color: '#60a5fa',
                fontWeight: 800,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
                fontSize: 28,
                background: 'linear-gradient(90deg, #60a5fa, #a78bfa)',
                backgroundClip: 'text',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              {credentials.slice(0, 2).join(' & ')}
            </span>
          )}

          <h1
            style={{
              color: 'white',
              fontWeight: 900,
              fontSize: 72,
              lineHeight: 1.1,
              margin: 0,
              fontFamily: 'system-ui, sans-serif',
            }}
          >
            {identity.name || PERSON.name}
          </h1>

          {role && (
            <span style={{ color: '#94a3b8', fontSize: 32, fontWeight: 600, marginTop: '10px' }}>{role}</span>
          )}
        </div>

        {phrases.length > 0 && (
          <div style={{ position: 'absolute', bottom: 60, display: 'flex', gap: '16px' }}>
            {phrases.map((phrase, index) => (
              <span
                key={phrase}
                style={{ ...PILLS[index], padding: '12px 24px', borderRadius: 9999, fontSize: 20, fontWeight: 600 }}
              >
                {phrase}
              </span>
            ))}
          </div>
        )}

        {/* Bottom line */}
        <div
          style={{
            position: 'absolute',
            bottom: 30,
            width: '200px',
            height: 4,
            background: 'linear-gradient(90deg, transparent, #3b82f6, transparent)',
          }}
        />
      </div>
    ),
    { ...size }
  );
}
