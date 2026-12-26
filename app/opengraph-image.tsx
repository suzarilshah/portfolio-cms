import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { PERSON, SITE_URL } from '@/lib/site';
import { getSettings, getVisibleContent } from '@/lib/site-data';

export const revalidate = 300;
export const alt = `${PERSON.name}, portfolio`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const font = (weight: 600 | 700) =>
  readFile(join(process.cwd(), `assets/fonts/schibsted-grotesk-latin-${weight}-normal.woff`));

/** The portrait as a data URL. The picture is still correct without it. */
async function portrait(url: unknown): Promise<string | null> {
  if (typeof url !== 'string' || !url.startsWith('https://')) return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    const type = response.headers.get('content-type') ?? '';
    // The two formats that the renderer can draw.
    if (!response.ok || !/^image\/(jpeg|png)/.test(type)) return null;
    return `data:${type};base64,${Buffer.from(await response.arrayBuffer()).toString('base64')}`;
  } catch {
    return null;
  }
}

/**
 * The picture that LinkedIn, X and chat apps show for a link to this site.
 *
 * Every word comes from the CMS. An old version had a job title in the code,
 * and it stayed wrong after the job changed.
 */
export default async function Image() {
  const [settings, content, semibold, bold] = await Promise.all([getSettings(), getVisibleContent(), font(600), font(700)]);
  const identity = settings.identity ?? {};
  const photo = await portrait(settings.profile_photo_url);
  const role = [identity.job_title, identity.employer].filter(Boolean).join(' at ');
  const credentials: string[] = (content.hero?.credentials ?? [])
    .map((credential: { label?: string }) => credential?.label)
    .filter(Boolean)
    .slice(0, 3);

  // The renderer reads no CSS variables. These are the values of tokens.css in hex.
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#ffffff', color: '#14161f' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '68px 60px 60px 72px' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 80, fontWeight: 700, lineHeight: 1.04, letterSpacing: '-0.025em' }}>
              {identity.name || PERSON.name}
            </div>
            {role && <div style={{ marginTop: 28, fontSize: 34, fontWeight: 600, lineHeight: 1.3 }}>{role}</div>}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', fontSize: 28, fontWeight: 600, lineHeight: 1.4, color: '#4a4f61' }}>
            {credentials.length > 0 && <div>{credentials.join(', ')}</div>}
            <div style={{ marginTop: 6 }}>{new URL(SITE_URL).host.replace(/^www\./, '')}</div>
          </div>
        </div>
        {photo && (
          <img src={photo} alt="" width={472} height={630} style={{ objectFit: 'cover' }} />
        )}
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Schibsted Grotesk', data: semibold, weight: 600 },
        { name: 'Schibsted Grotesk', data: bold, weight: 700 },
      ],
    }
  );
}
