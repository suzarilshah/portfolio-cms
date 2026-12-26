import { beforeEach, describe, expect, it, vi } from 'vitest';

const query = vi.hoisted(() => vi.fn());
const publicContentChanged = vi.hoisted(() => vi.fn());
vi.mock('@/lib/security/database', () => ({ secureDb: { query } }));
vi.mock('@/lib/security/middleware', () => ({ createSecureAPIHandler: (handler: unknown) => handler }));
vi.mock('@/lib/publish', () => ({ publicContentChanged }));

import { POST as restoreProject } from '@/app/api/cms/projects/history/route';
import { POST as saveSection } from '@/app/api/cms/sections/route';
import { migrateRoles } from '@/lib/content/experience';

const post = (body: unknown) =>
  new Request('https://site.example/api', { method: 'POST', body: JSON.stringify(body) }) as never;

beforeEach(() => {
  query.mockReset();
  publicContentChanged.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('section save', () => {
  it('clears the cache even when the history insert fails', async () => {
    query.mockResolvedValueOnce([{ section_key: 'contact' }]).mockRejectedValueOnce(new Error('down'));
    const response = await saveSection(post({ section_key: 'contact', content: { title: 'Hello' } }));
    expect(response.status).toBe(500);
    expect(publicContentChanged).toHaveBeenCalledOnce();
  });

  it('leaves the cache alone when nothing was saved', async () => {
    query.mockRejectedValueOnce(new Error('down'));
    await saveSection(post({ section_key: 'contact', content: { title: 'Hello' } }));
    expect(publicContentChanged).not.toHaveBeenCalled();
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
