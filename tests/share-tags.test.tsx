import { inflateSync } from 'node:zlib';
import { ImageResponse } from 'next/og';
import { afterEach, describe, expect, it, vi } from 'vitest';

const data = vi.hoisted(() => ({
  content: {} as Record<string, any>,
  settings: {} as Record<string, any>,
  projects: [] as Record<string, any>[],
}));
vi.mock('@/lib/site-data', () => ({
  getSettings: async () => data.settings,
  getVisibleContent: async () => data.content,
  getProjects: async () => data.projects,
  getBadges: async () => [],
  getLastModified: async () => undefined,
}));
vi.mock('next/font/local', () => ({ default: () => ({ variable: 'font' }) }));

import { generateMetadata as faqMetadata } from '@/app/faq/page';
import { generateMetadata as homeMetadata } from '@/app/layout';
import { GET } from '@/app/opengraph-image/route';
import { generateMetadata as resumeMetadata } from '@/app/resume/page';
import { generateMetadata as workMetadata } from '@/app/work/[slug]/page';
import { projectSlug } from '@/lib/projects';
import { CARD, LABEL_BAND, ShareCard, loadShareFonts, shareWords } from '@/lib/share-card';
import { CARD_DESIGN, shareAlt, sharePicture, shareTags, shareVersion } from '@/lib/share-meta';
import { PERSON, SITE_URL } from '@/lib/site';

const PHOTO = 'https://abc123.public.blob.vercel-storage.com/settings/me.jpg';
const settings = {
  identity: { name: 'Ada Example', job_title: 'Engineer', employer: 'Swift' },
  profile_photo_url: PHOTO,
};
const hero = {
  credentials: [{ label: 'Docker Captain' }, { label: 'Microsoft MVP' }],
  secondary_cta: { label: 'See the work' },
};
const words = () => shareWords(settings, hero);

afterEach(() => {
  vi.unstubAllGlobals();
  data.content = {};
  data.settings = {};
  data.projects = [];
});

describe('the version of the share card', () => {
  it('is the same for the same card', () => {
    expect(shareVersion(words())).toBe(shareVersion(words()));
    expect(shareVersion(words())).toMatch(/^[0-9a-f]{10}$/);
  });

  it('changes when a word, the photo or the drawing changes', () => {
    const now = shareVersion(words());
    const other = (change: Record<string, any>, heroChange: Record<string, any> = {}) =>
      shareVersion(shareWords({ ...settings, ...change }, { ...hero, ...heroChange }));
    expect(other({ identity: { ...settings.identity, name: 'Ada Sample' } })).not.toBe(now);
    expect(other({ identity: { ...settings.identity, employer: 'Docker' } })).not.toBe(now);
    expect(other({ profile_photo_url: PHOTO.replace('me.jpg', 'new.jpg') })).not.toBe(now);
    expect(other({}, { credentials: [{ label: 'Docker Captain' }] })).not.toBe(now);
    expect(other({}, { secondary_cta: { label: 'Read the resume' } })).not.toBe(now);
    expect(shareVersion(words(), CARD_DESIGN + 1)).not.toBe(now);
  });

  it('does not change for a setting that the card does not show', () => {
    expect(shareVersion(shareWords({ ...settings, seo_title: 'Another title' }, hero))).toBe(shareVersion(words()));
  });
});

describe('the words for a reader who cannot see the card', () => {
  it('says the name, the job and the credentials that the card shows', () => {
    expect(shareAlt(words())).toBe('Ada Example, Engineer at Swift. Docker Captain, Microsoft MVP.');
  });

  it('says the name alone when nothing else is saved', () => {
    expect(shareAlt(shareWords({}, undefined))).toBe(`${PERSON.name}.`);
  });
});

describe('the picture in the share tags', () => {
  it('has the address with the version, the size and the kind', () => {
    expect(sharePicture(words())).toEqual({
      url: `${SITE_URL}/opengraph-image?v=${shareVersion(words())}`,
      width: 1200,
      height: 630,
      type: 'image/png',
      alt: 'Ada Example, Engineer at Swift. Docker Captain, Microsoft MVP.',
    });
  });
});

describe('the share tags of a page', () => {
  const tags = () => shareTags({ words: words(), title: 'A page', description: 'About the page.', url: `${SITE_URL}/page`, type: 'website' });

  it('gives each app the title and the text of that page', () => {
    const { openGraph, twitter } = tags();
    expect(openGraph).toMatchObject({ title: 'A page', description: 'About the page.', url: `${SITE_URL}/page`, type: 'website' });
    expect(twitter).toMatchObject({ card: 'summary_large_image', title: 'A page', description: 'About the page.' });
  });

  it('names the site and the account', () => {
    const { openGraph, twitter } = tags();
    expect(openGraph).toMatchObject({ siteName: PERSON.name, locale: 'en_US' });
    expect(twitter).toMatchObject({ site: PERSON.twitter, creator: PERSON.twitter });
  });

  it('gives the card with its size to each app', () => {
    const { openGraph, twitter } = tags();
    expect(openGraph.images).toEqual([sharePicture(words())]);
    expect(twitter.images).toEqual([{ url: sharePicture(words()).url, alt: sharePicture(words()).alt }]);
  });

  it('takes another picture when the page has one', () => {
    const picture = { url: 'https://abc123.public.blob.vercel-storage.com/projects/octo.png', alt: 'Screenshot of Octo' };
    const { openGraph, twitter } = shareTags({ words: words(), title: 'Octo', description: 'A project.', url: `${SITE_URL}/work/octo-8`, type: 'article', picture });
    expect(openGraph.images).toEqual([picture]);
    expect(twitter.images).toEqual([picture]);
  });
});

describe('the share tags of each public page', () => {
  const project = { id: 8, title: 'Octo', tagline: 'Videos from scripts.', technologies: ['Azure'], thumbnail_url: null, snapshot_url: null };
  const pictures = (value: unknown) => [value].flat().map((image: any) => String(image?.url ?? image));
  const pages = {
    home: () => homeMetadata(),
    resume: () => resumeMetadata(),
    faq: () => faqMetadata(),
    work: () => workMetadata({ params: Promise.resolve({ slug: projectSlug(project as any) }) }),
  };
  const fill = () => {
    data.settings = settings;
    data.content = { hero, projects: { title: 'Projects' } };
    data.projects = [project];
  };

  it.each(Object.keys(pages))('%s: the card with the version for each app', async (page) => {
    fill();
    const metadata = await pages[page as keyof typeof pages]();
    const card = sharePicture(words()).url;
    expect(pictures(metadata.openGraph?.images)).toEqual([card]);
    expect(pictures(metadata.twitter?.images)).toEqual([card]);
    expect([metadata.openGraph?.images].flat()[0]).toMatchObject({ width: 1200, height: 630, type: 'image/png' });
    expect(([metadata.twitter?.images].flat()[0] as any).alt).toBe(shareAlt(words()));
  });

  it.each(Object.keys(pages))('%s: X gets the title of this page, the site and the account', async (page) => {
    fill();
    const metadata = await pages[page as keyof typeof pages]();
    expect(metadata.twitter).toMatchObject({ card: 'summary_large_image', site: PERSON.twitter, creator: PERSON.twitter });
    expect(metadata.twitter?.title).toBe(metadata.openGraph?.title);
    expect(metadata.twitter?.description).toBe(metadata.openGraph?.description);
    expect(metadata.openGraph).toMatchObject({ siteName: PERSON.name, locale: 'en_US' });
  });

  it('the resume and the questions page do not carry the title of the home page', async () => {
    fill();
    const home = (await pages.home()).twitter?.title;
    expect((await pages.resume()).twitter?.title).not.toBe(home);
    expect((await pages.faq()).twitter?.title).not.toBe(home);
  });

  it('a project with a picture shows that picture', async () => {
    fill();
    const shot = 'https://abc123.public.blob.vercel-storage.com/projects/octo.png';
    data.projects = [{ ...project, thumbnail_url: shot }];
    const metadata = await pages.work();
    expect(pictures(metadata.openGraph?.images)).toEqual([shot]);
    expect(pictures(metadata.twitter?.images)).toEqual([shot]);
    expect(([metadata.twitter?.images].flat()[0] as any).alt).toBe('Screenshot of Octo');
  });

  it('the picture changes its address when the owner changes jobs', async () => {
    fill();
    const before = pictures((await pages.home()).openGraph?.images)[0];
    data.settings = { ...settings, identity: { ...settings.identity, employer: 'Docker' } };
    expect(pictures((await pages.home()).openGraph?.images)[0]).not.toBe(before);
  });
});

/** The pixels of a PNG of 8 bits with red, green, blue and alpha, as the renderer makes it. */
function pixels(png: Buffer) {
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  expect([png[24], png[25], png[28]]).toEqual([8, 6, 0]);
  const parts: Buffer[] = [];
  for (let at = 8; at < png.length; ) {
    const length = png.readUInt32BE(at);
    if (png.subarray(at + 4, at + 8).toString() === 'IDAT') parts.push(png.subarray(at + 8, at + 8 + length));
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * 4;
  const out = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x += 1) {
      const left = x >= 4 ? out[y * stride + x - 4] : 0;
      const up = y > 0 ? out[(y - 1) * stride + x] : 0;
      const upLeft = x >= 4 && y > 0 ? out[(y - 1) * stride + x - 4] : 0;
      const estimate = left + up - upLeft;
      const paeth =
        Math.abs(estimate - left) <= Math.abs(estimate - up) && Math.abs(estimate - left) <= Math.abs(estimate - upLeft)
          ? left
          : Math.abs(estimate - up) <= Math.abs(estimate - upLeft)
            ? up
            : upLeft;
      const add = [0, left, up, (left + up) >> 1, paeth][filter];
      out[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + add) & 255;
    }
  }
  /** True when a pixel of the ink colour (dark) is in this box. */
  return (box: { left: number; right: number; top: number; bottom: number }) => {
    for (let y = box.top; y < box.bottom; y += 1) {
      for (let x = box.left; x < box.right; x += 1) {
        const at = y * stride + x * 4;
        if (out[at] < 90 && out[at + 1] < 90 && out[at + 2] < 110) return true;
      }
    }
    return false;
  };
}

// A 1 x 1 PNG: the smallest picture that the renderer reads.
const PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

describe('the place of the X title label', () => {
  // X draws the title of the page over the bottom left of the picture: a label
  // of 20 px, 12 px from the edges, on a card that can be 340 px wide.
  const draw = async (photo: string | null, shown = words()) => {
    const response = new ImageResponse(<ShareCard words={shown} photo={photo} />, { ...CARD, fonts: await loadShareFonts() });
    return pixels(Buffer.from(await response.arrayBuffer()));
  };

  it('is a band of 110 px or more', () => {
    expect(LABEL_BAND).toBeGreaterThanOrEqual(110);
  });

  it('holds no text and no button, with and without the photo', async () => {
    const band = { left: 0, right: 700, top: CARD.height - LABEL_BAND, bottom: CARD.height };
    expect((await draw(PIXEL))(band)).toBe(false);
    expect((await draw(null))({ ...band, right: CARD.width })).toBe(false);
  });

  it('stays empty for a name on three lines with a job on two lines', async () => {
    const identity = { name: 'Anna Maria Sophia Lee Wong', job_title: 'Senior IT Systems & Customer Engineer', employer: 'Swift' };
    const ink = await draw(PIXEL, shareWords({ ...settings, identity }, hero));
    expect(ink({ left: 0, right: 700, top: CARD.height - LABEL_BAND, bottom: CARD.height })).toBe(false);
  });

  it('still shows the button above the band', async () => {
    const ink = await draw(null);
    expect(ink({ left: 64, right: 400, top: CARD.height - LABEL_BAND - 90, bottom: CARD.height - LABEL_BAND })).toBe(true);
  });
});

describe('the share picture route', () => {
  const size = (png: Buffer) => [png.readUInt32BE(16), png.readUInt32BE(20)];

  it('is a PNG of 1200 by 630', async () => {
    data.settings = { identity: settings.identity };
    data.content = { hero };
    const response = await GET();
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(size(Buffer.from(await response.arrayBuffer()))).toEqual([1200, 630]);
  });

  it('is not kept for a year: the address with no version must show a new card', async () => {
    const cache = (await GET()).headers.get('cache-control') ?? '';
    expect(cache).not.toContain('immutable');
    expect(cache).toContain('max-age=3600');
  });
});
