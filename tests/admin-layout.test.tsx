import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

// Stack Auth's useUser suspends on the server until it has read the session.
vi.mock('@stackframe/stack', () => ({
  StackProvider: ({ children }: any) => children,
  StackTheme: ({ children }: any) => children,
  useUser: () => {
    throw new Promise(() => {});
  },
}));
vi.mock('@/stack', () => ({
  stackServerApp: { getUser: async () => ({ displayName: 'Owner', primaryEmail: 'owner@example.com' }) },
}));
vi.mock('@/lib/security/admin', () => ({ isAdminEmail: () => true, isAdminUser: () => true }));
vi.mock('@/lib/db', () => ({ default: { query: async () => ({ rows: [] }) } }));
vi.mock('next/navigation', () => ({ usePathname: () => '/admin', redirect: vi.fn() }));

import AdminLayout from '@/app/admin/layout';

describe('admin layout', () => {
  // app/admin/loading.tsx wraps the page, not the layout, so a hook that
  // suspends in the layout needs its own boundary or every CMS page is a 500.
  it('renders for the signed-in owner while the session is still loading', async () => {
    const html = renderToString(await AdminLayout({ children: <p>Editor</p> }));
    expect(html).toContain('Editor');
    expect(html).toContain('owner@example.com');
  });
});
