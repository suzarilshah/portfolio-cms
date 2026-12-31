import { beforeEach, describe, expect, it, vi } from 'vitest';

const query = vi.hoisted(() => vi.fn());
const publicContentChanged = vi.hoisted(() => vi.fn());
vi.mock('@/lib/security/database', () => ({ secureDb: { query } }));
vi.mock('@/lib/security/middleware', () => ({ createSecureAPIHandler: (handler: unknown) => handler }));
vi.mock('@/lib/publish', () => ({ publicContentChanged }));

import { POST as restoreProject } from '@/app/api/cms/projects/history/route';
import { POST as saveSection } from '@/app/api/cms/sections/route';
import { POST as saveSettings } from '@/app/api/cms/settings/route';
import { migrateRoles } from '@/lib/content/experience';

const post = (body: unknown) =>
  new Request('https://site.example/api', { method: 'POST', body: JSON.stringify(body) }) as never;

beforeEach(() => {
  query.mockReset();
  publicContentChanged.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('section save', () => {
  // The history insert was a second query. When it failed, the content was
  // saved and the answer was an error. Now one statement writes the two.
  it('has no query after the content is saved', async () => {
    query.mockResolvedValueOnce([{ section_key: 'contact' }]).mockRejectedValueOnce(new Error('down'));
    const response = await saveSection(post({ section_key: 'contact', content: { title: 'Hello' } }));
    expect(response.status).toBe(200);
    expect(query).toHaveBeenCalledOnce();
    expect(publicContentChanged).toHaveBeenCalledOnce();
  });

  it('leaves the cache alone when nothing was saved', async () => {
    query.mockRejectedValueOnce(new Error('down'));
    await saveSection(post({ section_key: 'contact', content: { title: 'Hello' } }));
    expect(publicContentChanged).not.toHaveBeenCalled();
  });
});

describe('settings save', () => {
  const save = async (body: object) => {
    query.mockResolvedValue([{ id: 1 }]);
    const response = await saveSettings(post(body));
    const update = query.mock.calls.find(([sql]) => String(sql).includes('UPDATE site_settings'));
    return { response, update, navItems: update?.[1][15], identity: update && JSON.parse(update[1][17]) };
  };

  it('saves the analytics IDs and codes, and refuses one with a wrong shape', async () => {
    const ids = {
      ga_measurement_id: ' G-ABC123DEF4 ',
      clarity_project_id: 'abc123def4',
      google_verification: 'a'.repeat(43),
      bing_verification: 'A1B2C3D4E5F60718293A4B5C6D7E8F90',
      indexnow_key: 'abcdef1234567890',
    };
    const saved = await save(ids);
    expect(saved.response.status).toBe(200);
    expect(saved.update?.[1].slice(18, 23)).toEqual(Object.values(ids).map((value) => value.trim()));
    expect(String(saved.update?.[0])).toContain('clarity_project_id = $20');

    for (const body of [
      { ga_measurement_id: 'UA-12345-1' },
      { ga_measurement_id: 'G-ABC"><script>' },
      { clarity_project_id: 'abc/../x' },
      { bing_verification: 'not-hex' },
      { indexnow_key: 'short' },
    ]) {
      query.mockReset();
      publicContentChanged.mockReset();
      const { response } = await save(body);
      expect(response.status).toBe(400);
      expect((await response.json()).error).toMatch(/does not have the correct format/);
      expect(query).not.toHaveBeenCalled();
      expect(publicContentChanged).not.toHaveBeenCalled();
    }
  });

  it('keeps "never set" apart from "all links removed"', async () => {
    expect((await save({ nav_items: null })).navItems).toBeNull();
    query.mockReset();
    expect((await save({ nav_items: [] })).navItems).toBe('[]');
  });

  it('refuses a link that is too long, and writes nothing', async () => {
    const href = `https://x.example/${'a'.repeat(500)}`;
    for (const body of [{ nav_items: [{ label: 'Docs', href }] }, { footer: { links: [{ label: 'Docs', href }] } }, { identity: { same_as: [href] } }]) {
      const { response } = await save(body);
      expect(response.status).toBe(400);
      expect((await response.json()).error).toMatch(/max 500 characters/);
    }
    expect(query).not.toHaveBeenCalled();
    expect(publicContentChanged).not.toHaveBeenCalled();
  });

  it('keeps a profile link of 400 characters whole', async () => {
    const url = `https://x.example/${'a'.repeat(382)}`;
    expect((await save({ identity: { same_as: [url] } })).identity.same_as).toEqual([url]);
  });
});

describe('project restore', () => {
  const restore = async (snapshot: object) => {
    query
      .mockResolvedValueOnce([{ project_id: 7, snapshot: { title: 'T', category: 'C', ...snapshot } }])
      .mockResolvedValue([{ id: 7 }]);
    await restoreProject(post({ history_id: 1 }));
    const [sql, params] = query.mock.calls[1];
    // $11 and $12 are the values, $14 and $15 say whether to write them.
    expect(sql).toContain('CASE WHEN $14::boolean THEN $11::text ELSE project_url END');
    return { url: params[10], writeUrl: params[13], writeThumbnail: params[14] };
  };

  it('restores a URL that was empty in that version', async () => {
    expect(await restore({ project_url: null, thumbnail_url: null })).toEqual({
      url: null,
      writeUrl: true,
      writeThumbnail: true,
    });
  });

  it('keeps the current URL when the old version did not store one', async () => {
    expect(await restore({})).toEqual({ url: null, writeUrl: false, writeThumbnail: false });
  });

  // The editor lets the owner clear the category and the year, and a save
  // stores them as null. That version must come back as it was.
  const restoreRow = async (snapshot: object) => {
    query.mockResolvedValueOnce([{ id: 1, project_id: 7, snapshot }]).mockResolvedValue([{ id: 7 }]);
    const response = await restoreProject(post({ history_id: 1 }));
    const update = query.mock.calls.find(([sql]) => String(sql).includes('UPDATE projects'));
    return { status: response.status, category: update?.[1][6], year: update?.[1][8] };
  };

  it('restores a version with a cleared category', async () => {
    expect(await restoreRow({ title: 'Portal', category: null, year: '2024' })).toEqual({
      status: 200,
      category: null,
      year: '2024',
    });
    expect(publicContentChanged).toHaveBeenCalledOnce();
  });

  it('restores a cleared year as empty, not as this year', async () => {
    expect(await restoreRow({ title: 'Portal', category: 'Cloud', year: null })).toMatchObject({
      status: 200,
      year: null,
    });
  });

  it('gives an early version with no year the current year, as before', async () => {
    expect(await restoreRow({ title: 'Portal', category: 'Cloud' })).toMatchObject({
      status: 200,
      year: new Date().getFullYear(),
    });
  });

  it('still refuses a version with no title', async () => {
    expect((await restoreRow({ category: 'Cloud' })).status).toBe(400);
    expect(publicContentChanged).not.toHaveBeenCalled();
  });
});

describe('experience roles', () => {
  const old = [{ role: 'Engineer' }];

  it('reads roles stored under the older key', () => {
    expect(migrateRoles({ jobs: old } as { work_experience?: typeof old; jobs?: typeof old }).work_experience).toEqual(old);
  });

  it('does not bring back roles the owner deleted', () => {
    expect(migrateRoles({ work_experience: [], jobs: old }).work_experience).toEqual([]);
  });
});
