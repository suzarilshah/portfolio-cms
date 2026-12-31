import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const query = vi.hoisted(() => vi.fn());
const publicContentChanged = vi.hoisted(() => vi.fn());
vi.mock('@/lib/security/database', () => ({ secureDb: { query } }));
vi.mock('@/lib/security/middleware', () => ({ createSecureAPIHandler: (handler: unknown) => handler }));
vi.mock('@/lib/publish', () => ({ publicContentChanged }));

import { GET as readSection, POST as saveSection } from '@/app/api/cms/sections/route';
import { GET as readSettings, POST as saveSettings } from '@/app/api/cms/settings/route';
import { SaveBar } from '@/app/admin/components/ui';
import { CONFLICT_MESSAGE, readConflict, saveError } from '@/app/admin/components/revision';
import { isRevision } from '@/lib/revision';

/**
 * Two tabs hold the same screen. The first one saves. The second one must not
 * put its older copy over that save without a question.
 */

const OPENED = 'a'.repeat(32);
const NEWER = 'b'.repeat(32);
const SAVED = 'c'.repeat(32);

const post = (body: unknown) =>
  new Request('https://site.example/api', { method: 'POST', body: JSON.stringify(body) }) as never;
const get = (search = '') => new Request(`https://site.example/api${search}`) as never;

const sqlOf = (call: unknown[]) => String(call[0]).replace(/\s+/g, ' ');
const writes = () => query.mock.calls.filter((call) => /^\s*(WITH|INSERT|UPDATE|DELETE)/i.test(String(call[0])));

beforeEach(() => {
  query.mockReset();
  publicContentChanged.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('a revision mark', () => {
  it('is 32 hex characters and nothing else', () => {
    expect(isRevision(OPENED)).toBe(true);
    expect(isRevision('d41d8cd98f00b204e9800998ecf8427e')).toBe(true);
    for (const value of ['', 'abc', 'A'.repeat(32), `${OPENED}'`, 'g'.repeat(32), null, undefined, 5, {}]) {
      expect(isRevision(value)).toBe(false);
    }
  });
});

describe('reading a section', () => {
  it('gives the mark of the saved content', async () => {
    query.mockResolvedValueOnce([{ section_key: 'hero', content: {}, revision: OPENED }]);
    const response = await readSection(get('?key=hero'));
    expect((await response.json()).revision).toBe(OPENED);
    expect(sqlOf(query.mock.calls[0])).toContain('md5(content::text) AS revision');
  });
});

describe('saving a section', () => {
  const body = { section_key: 'contact', content: { title: 'Hello' } };

  it('saves when the content is still the one that the editor opened', async () => {
    query.mockResolvedValueOnce([{ section_key: 'contact', content: { title: 'Hello' }, revision: SAVED }]);
    const response = await saveSection(post({ ...body, base_revision: OPENED }));

    expect(response.status).toBe(200);
    expect((await response.json()).revision).toBe(SAVED);
    // One statement tests and writes, so no other save can come between them.
    const [update] = query.mock.calls;
    expect(sqlOf(update)).toContain('UPDATE content_sections SET content = $2');
    expect(sqlOf(update)).toContain('WHERE section_key = $1 AND md5(content::text) = $3');
    expect(update[1]).toEqual(['contact', JSON.stringify({ title: 'Hello' }), OPENED]);
    expect(publicContentChanged).toHaveBeenCalledOnce();
  });

  // The history record was a second statement. When it failed, the content was
  // saved but the answer was an error with no new mark, and the next try of the
  // owner was refused as the save of another tab.
  it.each([
    ['with the mark of the opened content', { base_revision: OPENED }],
    ['for a section with no row', { base_revision: null }],
    ['with no mark', {}],
  ])('writes the content and its history record in one statement, %s', async (_name, mark) => {
    query.mockResolvedValueOnce([{ section_key: 'contact', revision: SAVED }]);
    const response = await saveSection(post({ ...body, ...mark }));

    expect(response.status).toBe(200);
    expect(query).toHaveBeenCalledOnce();
    const sql = sqlOf(query.mock.calls[0]);
    expect(sql).toMatch(/^ ?WITH saved AS \( ?(INSERT INTO|UPDATE) content_sections/);
    expect(sql).toContain('INSERT INTO content_history (section_key, content) SELECT section_key, content FROM saved');
  });

  it('saves nothing and keeps the cache when that statement fails', async () => {
    query.mockRejectedValueOnce(new Error('history is down'));
    const response = await saveSection(post({ ...body, base_revision: OPENED }));

    expect(response.status).toBe(500);
    expect(query).toHaveBeenCalledOnce();
    expect(publicContentChanged).not.toHaveBeenCalled();
  });

  it('refuses when another save came first, and writes nothing', async () => {
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([{ revision: NEWER }]);
    const response = await saveSection(post({ ...body, base_revision: OPENED }));

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: 'conflict', revision: NEWER });
    // The one write statement found no row with the opened mark, so it wrote
    // no content and no history record. The second query only reads the mark.
    expect(writes()).toHaveLength(1);
    expect(sqlOf(query.mock.calls[1])).toMatch(/^ ?SELECT md5\(content::text\) AS revision/);
    expect(publicContentChanged).not.toHaveBeenCalled();
  });

  it('saves over the newer content when the owner chose that, with its mark', async () => {
    query.mockResolvedValueOnce([{ section_key: 'contact', revision: SAVED }]).mockResolvedValueOnce([]);
    const response = await saveSection(post({ ...body, base_revision: NEWER }));
    expect(response.status).toBe(200);
    expect(query.mock.calls[0][1][2]).toBe(NEWER);
  });

  it('makes the row when the editor opened a section with no row', async () => {
    query.mockResolvedValueOnce([{ section_key: 'contact', revision: SAVED }]).mockResolvedValueOnce([]);
    const response = await saveSection(post({ ...body, base_revision: null }));

    expect(response.status).toBe(200);
    expect(sqlOf(query.mock.calls[0])).toContain('ON CONFLICT (section_key) DO NOTHING');
  });

  it('refuses when another tab made the row first', async () => {
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([{ revision: NEWER }]);
    const response = await saveSection(post({ ...body, base_revision: null }));

    expect(response.status).toBe(409);
    expect((await response.json()).revision).toBe(NEWER);
    expect(publicContentChanged).not.toHaveBeenCalled();
  });

  it('makes the row again when it is gone', async () => {
    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ section_key: 'contact', revision: SAVED }])
      .mockResolvedValueOnce([]);
    const response = await saveSection(post({ ...body, base_revision: OPENED }));

    expect(response.status).toBe(200);
    expect(sqlOf(query.mock.calls[2])).toContain('INSERT INTO content_sections');
  });

  // A tab that was open during an update sends no mark. It saves as before.
  it('saves with no test when the request has no mark', async () => {
    query.mockResolvedValueOnce([{ section_key: 'contact', revision: SAVED }]).mockResolvedValueOnce([]);
    const response = await saveSection(post(body));

    expect(response.status).toBe(200);
    expect(sqlOf(query.mock.calls[0])).toContain('DO UPDATE SET content = $2');
    expect(query.mock.calls[0][1]).toHaveLength(2);
  });

  it('refuses a mark that is not a mark, before any query', async () => {
    for (const base_revision of ["x' OR '1'='1", 'abc', 5, { a: 1 }, OPENED.toUpperCase()]) {
      const response = await saveSection(post({ ...body, base_revision }));
      expect(response.status).toBe(400);
    }
    expect(query).not.toHaveBeenCalled();
  });

  it('tests the content before the mark: a long text is still an error', async () => {
    const response = await saveSection(
      post({ section_key: 'skills', content: { intro: 'a'.repeat(1001) }, base_revision: OPENED })
    );
    expect(response.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });
});

describe('the settings', () => {
  const update = () => query.mock.calls.find((call) => sqlOf(call).includes('UPDATE site_settings'));

  it('gives the mark of the saved row', async () => {
    query.mockResolvedValueOnce([{ id: 1, revision: OPENED }]);
    const response = await readSettings(get());
    expect((await response.json()).revision).toBe(OPENED);
    expect(sqlOf(query.mock.calls[0])).toContain('md5(s::text) AS revision');
  });

  it('saves when the row is still the one that the form opened', async () => {
    query.mockResolvedValue([{ id: 1, revision: SAVED }]);
    const response = await saveSettings(post({ logo_text: 'Suzaril', base_revision: OPENED }));

    expect(response.status).toBe(200);
    expect((await response.json()).revision).toBe(SAVED);
    expect(sqlOf(update()!)).toContain('WHERE s.id = $24 AND md5(s::text) = $25');
    expect(update()![1][24]).toBe(OPENED);
    expect(update()![1]).toHaveLength(25);
    expect(publicContentChanged).toHaveBeenCalledOnce();
  });

  it('refuses when another save came first', async () => {
    query.mockImplementation(async (sql: string) => {
      if (/UPDATE site_settings/.test(sql)) return [];
      if (/SELECT md5/.test(sql)) return [{ revision: NEWER }];
      return [];
    });
    const response = await saveSettings(post({ logo_text: 'Suzaril', base_revision: OPENED }));

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: 'conflict', revision: NEWER });
    expect(publicContentChanged).not.toHaveBeenCalled();
  });

  it('saves with no test when the request has no mark', async () => {
    query.mockResolvedValue([{ id: 1, revision: SAVED }]);
    const response = await saveSettings(post({ logo_text: 'Suzaril' }));

    expect(response.status).toBe(200);
    expect(sqlOf(update()!)).toContain('WHERE s.id = $24 RETURNING');
    expect(update()![1]).toHaveLength(24);
  });

  it('refuses a mark that is not a mark', async () => {
    const response = await saveSettings(post({ logo_text: 'Suzaril', base_revision: 'nope' }));
    expect(response.status).toBe(400);
    expect(update()).toBeUndefined();
  });

  // The form sends back what it loaded. The mark must not become a setting.
  it('does not save the mark as a setting', async () => {
    query.mockResolvedValue([{ id: 1, revision: SAVED }]);
    await saveSettings(post({ logo_text: 'Suzaril', revision: OPENED, base_revision: OPENED }));
    expect(sqlOf(update()!)).not.toMatch(/\brevision\s*=/);
  });
});

describe('the editor', () => {
  it('reads a refusal as a conflict only with the code and status of one', () => {
    expect(readConflict(409, { code: 'conflict', revision: NEWER })).toEqual({ revision: NEWER });
    expect(readConflict(409, { code: 'conflict' })).toEqual({ revision: undefined });
    expect(readConflict(400, { code: 'conflict', revision: NEWER })).toBeNull();
    expect(readConflict(409, { error: 'Something else' })).toBeNull();
    expect(readConflict(409, null)).toBeNull();
  });

  it('names each refused field in plain words', () => {
    const details = [
      'Work experience 2, description must have max 1000 characters (now 1204)',
      'Work experience 2, tags: max 10 (now 11)',
    ];
    expect(saveError(400, { error: 'Validation failed', details })).toBe(
      'Not published. Work experience 2, description must have max 1000 characters (now 1204). Work experience 2, tags: max 10 (now 11).'
    );
    expect(saveError(400, { error: 'Invalid section key' })).toBe('Invalid section key');
    expect(saveError(500, null)).toBe('Save failed (500)');
    expect(saveError(400, { error: 'Validation failed', details: [] })).toBe('Validation failed');
  });

  it('shows the two choices in place of Publish', () => {
    const html = renderToStaticMarkup(
      <SaveBar
        dirty
        state={{ status: 'error', message: CONFLICT_MESSAGE }}
        onSave={() => {}}
        onReset={() => {}}
        conflict={{ onReload: () => {}, onOverwrite: () => {} }}
      />
    );
    expect(html).toContain(CONFLICT_MESSAGE);
    expect(html).toContain('Load saved version');
    expect(html).toContain('Publish my version');
    expect(html).toContain('role="alert"');
    // The plain buttons would send the old mark again, or drop the work with no word.
    expect(html).not.toMatch(/>\s*Publish\s*</);
    expect(html).not.toContain('Discard');
  });

  it('shows the plain buttons when there is no conflict', () => {
    const html = renderToStaticMarkup(
      <SaveBar dirty state={{ status: 'idle' }} onSave={() => {}} onReset={() => {}} />
    );
    expect(html).toMatch(/>\s*Publish\s*</);
    expect(html).toContain('Discard');
    expect(html).not.toContain('Publish my version');
  });
});
