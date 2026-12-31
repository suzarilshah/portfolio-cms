import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const session = vi.hoisted(() => ({ value: { user: null as any, isAdmin: false } }));

vi.mock('@stackframe/stack', () => ({
  StackProvider: ({ children }: any) => children,
  StackTheme: ({ children }: any) => children,
  useUser: () => null,
}));
vi.mock('@/stack', () => ({ stackServerApp: {} }));
vi.mock('@/lib/security/session', () => ({ getAdminSession: async () => session.value }));
// The page catches a failed query and shows empty numbers, so a query that
// throws proves nothing. The test counts the calls.
const dbQuery = vi.hoisted(() => vi.fn(async () => ({ rows: [] })));
vi.mock('@/lib/db', () => ({ default: { query: dbQuery } }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/admin',
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));

import AdminLayout from '@/app/admin/layout';
import AdminDashboard from '@/app/admin/page';

const ADMIN = join(__dirname, '..', 'app', 'admin');
const pages = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return pages(full);
    return entry === 'page.tsx' ? [full] : [];
  });

describe('a person who is not an admin', () => {
  it('goes to the sign-in page when there is no session', async () => {
    session.value = { user: null, isAdmin: false };
    await expect(AdminLayout({ children: <p>Editor</p> })).rejects.toThrow('redirect:/handler/sign-in');
  });

  it('sees the refusal and not the editor', async () => {
    session.value = { user: { primaryEmail: 'visitor@example.com' }, isAdmin: false };
    const html = renderToString(await AdminLayout({ children: <p>Editor</p> }));
    expect(html).toContain('Access denied');
    expect(html).toContain('restricted to the site owner');
    expect(html).not.toContain('Editor');
  });

  // The listed address is OWNER_EMAIL when ADMIN_EMAILS is not set.
  it('is told to verify a listed address that is not verified', async () => {
    const { OWNER_EMAIL } = await import('@/lib/security/admin');
    session.value = { user: { primaryEmail: OWNER_EMAIL, primaryEmailVerified: false }, isAdmin: false };
    const html = renderToString(await AdminLayout({ children: <p>Editor</p> }));
    expect(html).toContain('Verify your email address first');
    expect(html).toContain('/handler/account-settings');
    expect(html).not.toContain('Editor');
  });

  // Next.js can render a page without its layout, so the page checks too.
  it('gets nothing from the overview page, and the database is not read', async () => {
    process.env.DATABASE_URL = 'postgres://test';
    session.value = { user: { primaryEmail: 'visitor@example.com' }, isAdmin: false };
    dbQuery.mockClear();
    expect(await AdminDashboard()).toBeNull();
    expect(dbQuery).not.toHaveBeenCalled();
  });

  it('gets the overview when the person is the admin, and then the database is read', async () => {
    process.env.DATABASE_URL = 'postgres://test';
    session.value = { user: { primaryEmail: 'owner@example.com' }, isAdmin: true };
    dbQuery.mockClear();
    expect(await AdminDashboard()).not.toBeNull();
    expect(dbQuery).toHaveBeenCalled();
    session.value = { user: null, isAdmin: false };
  });
});

describe('CMS screens', () => {
  // `transition: all` also animates the outline, so the keyboard focus ring
  // faded in. A focus ring must show at once.
  it('do not animate every property', () => {
    const sources = (dir: string): string[] =>
      readdirSync(dir).flatMap((entry) => {
        const full = join(dir, entry);
        if (statSync(full).isDirectory()) return sources(full);
        return /\.(tsx|css)$/.test(entry) ? [full] : [];
      });
    const found = sources(ADMIN).filter((file) => /transition-all|transition:\s*all/.test(readFileSync(file, 'utf8')));
    expect(found.map((file) => relative(ADMIN, file))).toEqual([]);
  });

  for (const page of pages(ADMIN)) {
    it(`${relative(ADMIN, page)} has its own tab title`, () => {
      const layout = join(dirname(page), 'layout.tsx');
      const own = dirname(page) === ADMIN ? '' : existsSync(layout) ? readFileSync(layout, 'utf8') : '';
      expect(readFileSync(page, 'utf8') + own).toContain('adminTitle(');
    });
  }
});
