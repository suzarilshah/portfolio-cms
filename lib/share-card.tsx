import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { canOptimise } from '@/lib/images';
import { PERSON } from '@/lib/site';

/**
 * The share card: the picture that LinkedIn, X and chat apps show for a link to
 * this site (`app/opengraph-image/route.tsx` draws it).
 *
 * The owner chose this design from an HTML proof. It is the home page as a
 * card: the grid, the mono line with its rule, Inter in the ink colour, the
 * dark button. Each word comes from the CMS. A line with no saved text is left
 * out, and no credential is claimed from the code.
 *
 * The renderer (Satori) draws flex boxes only, and reads WOFF or TTF files, not
 * the WOFF2 files of the page. So the four font files are in `assets/fonts`.
 */

export const CARD = { width: 1200, height: 630 };
/** The window that shows the photo. */
export const PHOTO_BOX = { width: 400, height: 506 };
/**
 * X draws the title of the page over the bottom left of the picture: a label
 * of 20 px, 12 px from the edges, on a card that can be 340 px wide. On this
 * card of 1200 px that is the lowest 113 px. Nothing to read goes there: the
 * button once stood in it, and X covered its lower half.
 */
export const LABEL_BAND = 118;
/** Where the text starts, from the top. */
const TEXT_TOP = 48;

/**
 * Which part of the profile photo the card shows: how far to zoom in, and the
 * point (0 to 1 from the left and from the top) that goes to the centre.
 * These numbers fit the photo that was saved when the card was made. After a
 * new profile photo, look at /opengraph-image and set them again.
 */
export const SHARE_PHOTO_CROP = { zoom: 2, x: 0.29, y: 0.57 };

const INK = '#0f172a';
const ACCENT = '#4f46e5';
const SLATE = '#475569';
const GRID_LINE = '#9dfdf0';
const GRID_CELL = '#5eead4';
const GRID = 70;
const PAD = { x: 64, y: 56 };
const TEXT_WIDTH = { photo: 640, plain: CARD.width - 2 * PAD.x };
/** How many letters of the top line fit beside the photo, and with no photo. */
export const EYEBROW_MAX = { photo: 31, plain: 56 };
const NAME_SIZES = [96, 84, 72, 60];
const NAME_LINE = 0.98;
const ROLE = { gap: 24, line: 1.25, width: { photo: 480, plain: 820 } };
const EYEBROW_HEIGHT = 30;
const BUTTON_HEIGHT = 76;
const PHOTO_TYPES = ['image/jpeg', 'image/png'];
const PHOTO_MAX_BYTES = 4 * 1024 * 1024;

/** The filled cells of the grid: column, row, strength. */
const CELLS = [
  [10, 0, 0.3],
  [16, 1, 0.5],
  [9, 4, 0.22],
  [10, 8, 0.4],
  [16, 7, 0.3],
  [0, 0, 0.25],
] as const;

export interface ShareWords {
  credentials: string[];
  name: string;
  role: string | null;
  roleSize: number;
  button: string | null;
  photoUrl: string | null;
}

const clean = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/** The words of the card, from the saved settings and the visible hero. */
export function shareWords(settings: Record<string, any> | undefined, hero: Record<string, any> | undefined): ShareWords {
  const identity = settings?.identity ?? {};
  const role = [clean(identity.job_title), clean(identity.employer)].filter(Boolean).join(' at ');
  const credentials: string[] = (Array.isArray(hero?.credentials) ? hero.credentials : [])
    .map((credential: { label?: unknown }) => clean(credential?.label))
    .filter(Boolean);
  const photo = clean(settings?.profile_photo_url);
  return {
    credentials,
    name: clean(identity.name) || PERSON.name,
    role: role || null,
    roleSize: role.length > 56 ? 27 : 33,
    // The second hero button is the one that leads to the work.
    button: clean(hero?.secondary_cta?.label) || null,
    // The server fetches this address, so it must be a host that the site knows.
    photoUrl: photo && canOptimise(photo) ? photo : null,
  };
}

/** The first credentials, as many as fit on one line. Three at most, and the first always shows. */
export function shownCredentials(labels: string[], max: number): string[] {
  const shown: string[] = [];
  for (const label of labels.slice(0, 3)) {
    if (shown.length && [...shown, label].join(' · ').length > max) break;
    shown.push(label);
  }
  return shown;
}

/** The top line. */
export function eyebrow(labels: string[], max: number): string | null {
  return shownCredentials(labels, max).join(' · ') || null;
}

/** How many lines the name takes, when one letter takes `letter` of the size. */
function nameLines(words: string[], size: number, width: number, letter: number): number {
  let lines = 1;
  let used = 0;
  for (const word of words) {
    const need = word.length * letter * size;
    if (used && used + letter * size + need > width) {
      lines += 1;
      used = need;
    } else {
      used += (used ? letter * size : 0) + need;
    }
  }
  return lines;
}

/**
 * The largest size at which the name stays in its column and on three lines.
 * With `room`, the name must also be no higher than that: the column ends
 * above the band of the X label, so a high name gets a smaller size.
 */
export function nameSize(name: string, width: number, room: number = Infinity): number {
  const words = name.trim().split(/\s+/);
  const fits = (size: number) => {
    // Wide letters (M, m, W) take 0.7 of the size. For the count of lines a
    // letter takes 0.6, which is on the safe side.
    if (words.some((word) => word.length * 0.7 * size > width)) return false;
    if (nameLines(words, size, width, 0.6) > 3) return false;
    // For the height a letter takes 0.52, which is the measured width.
    return nameLines(words, size, width, 0.52) * size * NAME_LINE <= room;
  };
  return NAME_SIZES.find(fits) ?? NAME_SIZES[NAME_SIZES.length - 1];
}

/** Where the photo goes in its window. It always covers the window. */
export function photoFrame(crop: { zoom: number; x: number; y: number } = SHARE_PHOTO_CROP) {
  const zoom = Math.max(1, crop.zoom);
  const width = PHOTO_BOX.width * zoom;
  const height = PHOTO_BOX.height * zoom;
  const place = (box: number, full: number, point: number) =>
    Math.min(0, Math.max(box - full, box / 2 - point * full));
  return { width, height, left: place(PHOTO_BOX.width, width, crop.x), top: place(PHOTO_BOX.height, height, crop.y) };
}

/**
 * The photo as a data address, or nothing. The card must still draw when the
 * photo is away, slow, too large, or of a kind that the renderer cannot read.
 */
export async function loadSharePhoto(url: string | null, fetcher: typeof fetch = fetch): Promise<string | null> {
  if (!url) return null;
  try {
    const response = await fetcher(url, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) return null;
    const type = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
    if (!PHOTO_TYPES.includes(type)) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > PHOTO_MAX_BYTES) return null;
    return `data:${type};base64,${bytes.toString('base64')}`;
  } catch {
    return null;
  }
}

const FONT_FILES = [
  { name: 'Inter', weight: 500, file: 'inter-latin-500-normal.woff' },
  { name: 'Inter', weight: 600, file: 'inter-latin-600-normal.woff' },
  { name: 'Inter', weight: 800, file: 'inter-latin-800-normal.woff' },
  { name: 'JetBrains Mono', weight: 500, file: 'jetbrains-mono-latin-500-normal.woff' },
] as const;

let fonts: ReturnType<typeof readShareFonts> | undefined;

function readShareFonts() {
  return Promise.all(
    FONT_FILES.map(async ({ name, weight, file }) => ({
      name,
      weight,
      style: 'normal' as const,
      data: await readFile(join(process.cwd(), 'assets/fonts', file)),
    }))
  );
}

/** The fonts of the card. `next.config.js` puts the files beside the function. */
export function loadShareFonts() {
  fonts ??= readShareFonts();
  return fonts;
}

function Grid() {
  const columns = Math.ceil(CARD.width / GRID) + 1;
  const rows = Math.ceil(CARD.height / GRID) + 1;
  return (
    <div style={{ position: 'absolute', top: 0, left: 0, width: CARD.width, height: CARD.height, display: 'flex' }}>
      {Array.from({ length: columns }, (_, column) => (
        <div
          key={`c${column}`}
          style={{ position: 'absolute', top: 0, left: column * GRID - 2, width: 3, height: CARD.height, backgroundColor: GRID_LINE }}
        />
      ))}
      {Array.from({ length: rows }, (_, row) => (
        <div
          key={`r${row}`}
          style={{ position: 'absolute', left: 0, top: row * GRID - 2, height: 3, width: CARD.width, backgroundColor: GRID_LINE }}
        />
      ))}
      {CELLS.map(([column, row, opacity]) => (
        <div
          key={`${column}-${row}`}
          style={{
            position: 'absolute',
            left: column * GRID - 2,
            top: row * GRID - 2,
            width: GRID,
            height: GRID,
            backgroundColor: GRID_CELL,
            opacity,
          }}
        />
      ))}
      {/* The wash keeps the text side calm and lets the grid show at the right. */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: CARD.width,
          height: CARD.height,
          backgroundImage:
            'linear-gradient(90deg, rgba(255,255,255,0.96) 0%, rgba(255,255,255,0.94) 55%, rgba(255,255,255,0.2) 100%)',
        }}
      />
    </div>
  );
}

export function ShareCard({ words, photo }: { words: ShareWords; photo: string | null }) {
  const width = photo ? TEXT_WIDTH.photo : TEXT_WIDTH.plain;
  const top = eyebrow(words.credentials, photo ? EYEBROW_MAX.photo : EYEBROW_MAX.plain);
  const column = CARD.height - TEXT_TOP - LABEL_BAND;
  const roleWidth = photo ? ROLE.width.photo : ROLE.width.plain;
  const roleLines = words.role ? Math.ceil((words.role.length * 0.56 * words.roleSize) / roleWidth) : 0;
  const roleHeight = roleLines ? ROLE.gap + roleLines * ROLE.line * words.roleSize : 0;
  // What is left for the name, with 16 px of air above and below the block.
  const size = nameSize(words.name, width, column - EYEBROW_HEIGHT - BUTTON_HEIGHT - 32 - roleHeight);
  const frame = photoFrame();

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        width: CARD.width,
        height: CARD.height,
        overflow: 'hidden',
        backgroundColor: '#ffffff',
        color: INK,
        fontFamily: 'Inter',
      }}
    >
      <Grid />
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          width: CARD.width,
          height: CARD.height,
          padding: `0 ${PAD.x}px`,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            // From the bottom: if the words are too high, they go up, not into the band.
            justifyContent: 'flex-end',
            width,
            height: column,
            marginTop: TEXT_TOP,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', minHeight: EYEBROW_HEIGHT }}>
            {top && <div style={{ width: 56, height: 2, marginRight: 20, backgroundColor: ACCENT }} />}
            {top && (
              <div
                style={{
                  fontFamily: 'JetBrains Mono',
                  fontSize: 23,
                  fontWeight: 500,
                  letterSpacing: 3.9,
                  textTransform: 'uppercase',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: width - 76,
                  color: ACCENT,
                }}
              >
                {top}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, justifyContent: 'center' }}>
            <div style={{ fontSize: size, fontWeight: 800, lineHeight: NAME_LINE, letterSpacing: -0.04 * size, textWrap: 'balance' }}>
              {words.name}
            </div>
            {words.role && (
              <div
                style={{
                  marginTop: ROLE.gap,
                  maxWidth: roleWidth,
                  fontSize: words.roleSize,
                  fontWeight: 500,
                  lineHeight: ROLE.line,
                  color: SLATE,
                }}
              >
                {words.role}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', minHeight: BUTTON_HEIGHT }}>
            {words.button && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  height: BUTTON_HEIGHT,
                  padding: '0 34px 0 38px',
                  borderRadius: BUTTON_HEIGHT / 2,
                  backgroundColor: INK,
                  color: '#ffffff',
                  fontSize: 29,
                  fontWeight: 600,
                }}
              >
                <div>{words.button}</div>
                {/* Drawn, not typed: the font files hold no arrow. */}
                <svg width="30" height="30" viewBox="0 0 24 24" style={{ marginLeft: 20 }}>
                  <path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            )}
          </div>
        </div>

        {photo && (
          <div style={{ position: 'relative', display: 'flex', width: 412, height: 518, marginTop: PAD.y }}>
            <div style={{ position: 'absolute', left: 30, top: 30, width: PHOTO_BOX.width, height: 500, backgroundColor: GRID_CELL }} />
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 4,
                display: 'flex',
                width: PHOTO_BOX.width,
                height: PHOTO_BOX.height,
                overflow: 'hidden',
                borderRadius: 6,
                backgroundColor: '#e2e8f0',
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
              <img src={photo} width={frame.width} height={frame.height} style={{ position: 'absolute', objectFit: 'cover', ...frame }} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
