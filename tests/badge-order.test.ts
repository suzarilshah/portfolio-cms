import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const query = vi.hoisted(() => vi.fn());
const publicContentChanged = vi.hoisted(() => vi.fn());
vi.mock('@/lib/security/database', () => ({ secureDb: { query } }));
vi.mock('@/lib/security/middleware', () => ({ createSecureAPIHandler: (handler: unknown) => handler }));
vi.mock('@/lib/publish', () => ({ publicContentChanged }));
vi.mock('@/lib/credly', () => ({ fetchCredlyBadge: async () => ({ title: 'Badge', image_url: '' }) }));

import { POST as addBadge } from '@/app/api/cms/badges/route';
import { afterOrderFailed, numbered } from '@/app/admin/badges/order';

const post = (body: unknown) =>
  new Request('https://site.example/api/cms/badges', { method: 'POST', body: JSON.stringify(body) }) as never;
const insert = () => query.mock.calls.find(([sql]) => String(sql).includes('INSERT INTO badges'));

beforeEach(() => {
  query.mockReset();
  publicContentChanged.mockReset();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('a new badge', () => {
  // C:3 and D:4 are left after A and B go. "Number of badges + 1" is 3, and the
  // new badge then shows before D on the public page.
  it('goes after the last saved position, whatever the list length is', async () => {
    query.mockResolvedValueOnce([{ next: 5 }]).mockResolvedValueOnce([{ id: 9, badge_id: 'abc-123', sort_order: 5 }]);
    const response = await addBadge(post({ badge_id: 'abc-123' }));
    expect(response.status).toBe(200);
    expect(String(query.mock.calls[0][0])).toContain('MAX(sort_order)');
    expect(insert()?.[1][1]).toBe(5);
  });

  it('is first when there is no badge yet', async () => {
    query.mockResolvedValueOnce([{ next: 1 }]).mockResolvedValueOnce([{ id: 1 }]);
    await addBadge(post({ badge_id: 'abc-123' }));
    expect(insert()?.[1][1]).toBe(1);
  });

  it('does not take its position from the browser', async () => {
    query.mockResolvedValueOnce([{ next: 5 }]).mockResolvedValueOnce([{ id: 9 }]);
    await addBadge(post({ badge_id: 'abc-123', sort_order: 3 }));
    expect(insert()?.[1][1]).toBe(5);
  });

  it('is not sent with a position by the editor', () => {
    const source = readFileSync(join(__dirname, '..', 'app', 'admin', 'badges', 'BadgeManager.tsx'), 'utf8');
    expect(source).not.toMatch(/badges\.length \+ 1/);
  });
});

describe('the badge list in the editor', () => {
  const badge = (id: number, sort_order = id) => ({ id, badge_id: `b${id}`, sort_order });

  it('numbers the badges in the order shown', () => {
    expect(numbered([badge(3, 1), badge(1, 2), badge(2, 3)]).map((b) => [b.id, b.sort_order])).toEqual([
      [3, 1],
      [1, 2],
      [2, 3],
    ]);
    expect(numbered([badge(4), badge(2)]).map((b) => b.sort_order)).toEqual([1, 2]);
  });

  // The order save failed. The list goes back to the order from before the
  // drag, and what the owner did in the meantime stays.
  it('goes back to the old order after a failed save', () => {
    const before = [badge(1), badge(2), badge(3)];
    const dragged = numbered([before[2], before[0], before[1]]);
    expect(afterOrderFailed(dragged, before).map((b) => [b.id, b.sort_order])).toEqual([
      [1, 1],
      [2, 2],
      [3, 3],
    ]);
  });

  it('keeps a badge removed that was removed during the save', () => {
    const before = [badge(1), badge(2), badge(3)];
    const now = [badge(3, 1), badge(1, 2)];
    expect(afterOrderFailed(now, before).map((b) => b.id)).toEqual([1, 3]);
  });

  it('keeps a badge that was added during the save, at the end', () => {
    const before = [badge(1), badge(2)];
    const now = [badge(2, 1), badge(1, 2), badge(8, 3), badge(9, 4)];
    expect(afterOrderFailed(now, before).map((b) => b.id)).toEqual([1, 2, 8, 9]);
  });

  it('keeps a title that was refreshed during the save', () => {
    const before = [badge(1), badge(2)];
    const now = [{ ...badge(2, 1), title: 'New title' }, badge(1, 2)];
    expect(afterOrderFailed(now, before)[1]).toMatchObject({ id: 2, title: 'New title', sort_order: 2 });
  });
});

describe('the project editor', () => {
  // An upload takes seconds. What the owner types in that time must not be
  // replaced by the form as it was when the upload started.
  it('adds the uploaded picture to the form as it is now', () => {
    const source = readFileSync(join(__dirname, '..', 'app', 'admin', 'projects', 'page.tsx'), 'utf8');
    const afterUpload = source.slice(source.indexOf('await uploadPortfolioFile('));
    const write = afterUpload.slice(0, afterUpload.indexOf('finally'));
    expect(write).toMatch(/setFormData\(\s*\(?\w+\)?\s*=>/);
    expect(write).not.toMatch(/\.\.\.formData/);
  });
});
