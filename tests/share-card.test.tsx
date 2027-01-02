import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const data = vi.hoisted(() => ({ content: {} as Record<string, any>, settings: {} as Record<string, any> }));
vi.mock('@/lib/site-data', () => ({
  getSettings: async () => data.settings,
  getVisibleContent: async () => data.content,
  getProjects: async () => [],
  getBadges: async () => [],
  getLastModified: async () => undefined,
}));
vi.mock('next/font/local', () => ({ default: () => ({ variable: 'font' }) }));

import { generateMetadata } from '@/app/layout';
import { GET as Image } from '@/app/opengraph-image/route';
import {
  PHOTO_BOX,
  SHARE_PHOTO_CROP,
  ShareCard,
  eyebrow,
  loadSharePhoto,
  nameSize,
  photoFrame,
  shareWords,
} from '@/lib/share-card';
import { sharePicture } from '@/lib/share-meta';
import { PERSON, SITE_URL } from '@/lib/site';

const PHOTO = 'https://abc123.public.blob.vercel-storage.com/settings/me.jpg';
const settings = {
  identity: { name: 'Ada Example', job_title: 'Engineer', employer: 'Swift' },
  profile_photo_url: PHOTO,
};
const hero = {
  credentials: [{ label: 'Docker Captain' }, { label: ' Microsoft MVP ' }, { label: 'AWS Community Builder' }],
  primary_cta: { label: 'Talk to me' },
  secondary_cta: { label: ' See the work ' },
};

// A 1 x 1 PNG: the smallest picture that the renderer reads.
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
);
const answer = (body: Uint8Array, type: string, ok = true) =>
  ({ ok, headers: new Headers({ 'content-type': type }), arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) }) as unknown as Response;

afterEach(() => {
  vi.unstubAllGlobals();
  data.content = {};
  data.settings = {};
});

describe('the words of the share card', () => {
  it('takes each word from the saved content', () => {
    expect(shareWords(settings, hero)).toMatchObject({
      credentials: ['Docker Captain', 'Microsoft MVP', 'AWS Community Builder'],
      name: 'Ada Example',
      role: 'Engineer at Swift',
      button: 'See the work',
      photoUrl: PHOTO,
    });
  });

  it('leaves out a line that has no saved text', () => {
    const words = shareWords({}, { credentials: [], secondary_cta: { label: '  ' } });
    expect(words).toMatchObject({ credentials: [], role: null, button: null, photoUrl: null });
    expect(words.name).toBe(PERSON.name);
  });

  it('claims no credential and shows no button for a hero that is hidden or was never saved', () => {
    expect(shareWords(settings, undefined)).toMatchObject({ credentials: [], button: null });
    expect(shareWords(settings, {})).toMatchObject({ credentials: [], button: null });
  });

  it('shows the job alone when no employer is saved', () => {
    expect(shareWords({ identity: { job_title: 'Engineer' } }, hero).role).toBe('Engineer');
  });

  it('makes a long job line smaller', () => {
    const long = shareWords({ identity: { job_title: 'Senior Principal Systems and Customer Engineering Manager', employer: 'Swift' } }, hero);
    expect(long.roleSize).toBeLessThan(shareWords(settings, hero).roleSize);
  });

  it.each([
    ['a host that the site does not know', 'https://evil.example/me.jpg'],
    ['an address that is not https', 'http://abc123.public.blob.vercel-storage.com/me.jpg'],
    ['a text that is not an address', 'me.jpg'],
  ])('does not fetch a photo from %s', (_, url) => {
    expect(shareWords({ ...settings, profile_photo_url: url }, hero).photoUrl).toBeNull();
  });
});

describe('the top line', () => {
  const labels = ['Docker Captain', 'Microsoft MVP', 'AWS Community Builder'];

  it('takes the credentials that fit on one line, in their order', () => {
    expect(eyebrow(labels, 31)).toBe('Docker Captain · Microsoft MVP');
    expect(eyebrow(labels, 56)).toBe('Docker Captain · Microsoft MVP · AWS Community Builder');
  });

  it('takes three at most', () => {
    expect(eyebrow(['A', 'B', 'C', 'D'], 56)).toBe('A · B · C');
  });

  it('keeps the first credential when it is long', () => {
    expect(eyebrow(['Professional Technologist of the Board', 'MVP'], 31)).toBe('Professional Technologist of the Board');
  });

  it('is left out when no credential is saved', () => {
    expect(eyebrow([], 31)).toBeNull();
  });
});

describe('the size of the name', () => {
  it('is the full size for a name of usual length', () => {
    expect(nameSize('Muhammad Suzaril Shah', 640)).toBe(96);
    expect(nameSize('Ada Example', 640)).toBe(96);
  });

  it('goes down for a long word', () => {
    expect(nameSize('Suzarilshahrizal Shah', 640)).toBeLessThan(96);
  });

  it('goes down for a name of many words', () => {
    expect(nameSize('Muhammad Suzarilshah bin Zakaria bin Abdullah Rahman', 640)).toBeLessThan(96);
  });

  it('is larger where the card has no photo', () => {
    const name = 'Suzarilshahrizal Shah';
    expect(nameSize(name, 1072)).toBeGreaterThan(nameSize(name, 640));
  });

  it('never goes below the smallest size', () => {
    expect(nameSize('x'.repeat(80), 640)).toBe(60);
  });
});

describe('the cut of the photo', () => {
  it('is the cut of the approved design', () => {
    const frame = photoFrame();
    expect(frame.width).toBe(PHOTO_BOX.width * SHARE_PHOTO_CROP.zoom);
    expect(frame.height).toBe(PHOTO_BOX.height * SHARE_PHOTO_CROP.zoom);
    expect(frame.left).toBeCloseTo(-32, 0);
    expect(frame.top).toBeCloseTo(-324, 0);
  });

  it.each([
    { zoom: 2, x: 0, y: 0 },
    { zoom: 2, x: 1, y: 1 },
    { zoom: 3, x: 0.5, y: 0.5 },
    { zoom: 0.2, x: 0.3, y: 0.9 },
    { zoom: 1, x: -4, y: 7 },
  ])('never leaves a part of the box empty (%o)', (crop) => {
    const frame = photoFrame(crop);
    expect(frame.width).toBeGreaterThanOrEqual(PHOTO_BOX.width);
    expect(frame.height).toBeGreaterThanOrEqual(PHOTO_BOX.height);
    expect(frame.left).toBeLessThanOrEqual(0);
    expect(frame.top).toBeLessThanOrEqual(0);
    expect(frame.left + frame.width).toBeGreaterThanOrEqual(PHOTO_BOX.width);
    expect(frame.top + frame.height).toBeGreaterThanOrEqual(PHOTO_BOX.height);
  });
});

describe('the photo of the share card', () => {
  it('gives the picture as a data address', async () => {
    const fetcher = vi.fn(async () => answer(PIXEL, 'image/png'));
    const photo = await loadSharePhoto(PHOTO, fetcher);
    expect(fetcher).toHaveBeenCalledWith(PHOTO, expect.anything());
    expect(photo).toBe(`data:image/png;base64,${PIXEL.toString('base64')}`);
  });

  it.each([
    ['the answer is an error', () => answer(PIXEL, 'image/png', false)],
    ['the file is a kind that the renderer cannot read', () => answer(PIXEL, 'image/avif')],
    ['the file is a page, not a picture', () => answer(PIXEL, 'text/html')],
    ['the file is too large', () => answer(new Uint8Array(5 * 1024 * 1024), 'image/jpeg')],
  ])('gives nothing when %s', async (_, response) => {
    expect(await loadSharePhoto(PHOTO, async () => response())).toBeNull();
  });

  it('gives nothing when the request fails', async () => {
    expect(await loadSharePhoto(PHOTO, async () => { throw new Error('offline'); })).toBeNull();
  });

  it('does not make a request when there is no photo', async () => {
    const fetcher = vi.fn();
    expect(await loadSharePhoto(null, fetcher)).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe('the drawing of the share card', () => {
  const text = (markup: string) => markup.replace(/<[^>]+>/g, '|').split('|').map((part) => part.trim()).filter(Boolean);

  it('holds the saved words, and no word from the code', () => {
    const words = shareWords(settings, hero);
    const drawn = text(renderToStaticMarkup(<ShareCard words={words} photo={null} />));
    expect(drawn.join(' ')).toBe('Docker Captain · Microsoft MVP · AWS Community Builder Ada Example Engineer at Swift See the work');
  });

  it('draws the name alone when nothing else is saved', () => {
    const drawn = text(renderToStaticMarkup(<ShareCard words={shareWords({}, undefined)} photo={null} />));
    expect(drawn).toEqual([PERSON.name]);
  });

  it('takes fewer credentials beside the photo', () => {
    const drawn = text(renderToStaticMarkup(<ShareCard words={shareWords(settings, hero)} photo="data:image/png;base64,AAAA" />));
    expect(drawn[0]).toBe('Docker Captain · Microsoft MVP');
  });

  it('draws the photo only when one loaded', () => {
    const words = shareWords(settings, hero);
    expect(renderToStaticMarkup(<ShareCard words={words} photo={null} />)).not.toContain('<img');
    expect(renderToStaticMarkup(<ShareCard words={words} photo="data:image/png;base64,AAAA" />)).toContain('<img');
  });
});

describe('the share picture', () => {
  const size = (png: Buffer) => [png.readUInt32BE(16), png.readUInt32BE(20)];

  it('is a PNG of 1200 by 630 with the photo', async () => {
    data.settings = settings;
    data.content = { hero };
    const fetcher = vi.fn(async () => answer(PIXEL, 'image/png'));
    vi.stubGlobal('fetch', fetcher);
    const response = await Image();
    expect(fetcher).toHaveBeenCalledWith(PHOTO, expect.anything());
    const png = Buffer.from(await response.arrayBuffer());
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect(size(png)).toEqual([1200, 630]);
  });

  it('is still a picture when the photo does not load and nothing is saved', async () => {
    data.settings = { profile_photo_url: PHOTO };
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    const png = Buffer.from(await (await Image()).arrayBuffer());
    expect(size(png)).toEqual([1200, 630]);
  });
});

describe('the picture that each app gets', () => {
  it('is the generated card for X too, also when another picture is saved', async () => {
    data.settings = { ...settings, seo_og_image: 'https://abc123.public.blob.vercel-storage.com/settings/logo.png' };
    const metadata = await generateMetadata();
    const card = sharePicture(shareWords(data.settings, undefined)).url;
    expect(card.startsWith(`${SITE_URL}/opengraph-image?v=`)).toBe(true);
    const pictures = (value: unknown) => [value].flat().map((image: any) => String(image?.url ?? image));
    expect(pictures(metadata.twitter?.images)).toEqual([card]);
    expect(pictures(metadata.openGraph?.images)).toEqual([card]);
  });
});
