import { NextRequest } from 'next/server';
import { isValidElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ saved: vi.fn(), settings: {} as Record<string, unknown> }));
const mail = vi.hoisted(() => ({ takes: vi.fn() }));

const VERSION = {
  label: 'Cloud Solution Architect',
  summary: 'Only for a visitor who gives an address.',
  headline: 'Headline behind the email.',
  skills: ['Azure'],
  certifications: [],
  experience: [{ company: 'Swift', bullets: ['Bullet behind the email.'] }],
};
const FILE = 'https://files.example.test/cv.pdf';

// Next supplies `cache`; the React package in the tests does not have it.
vi.mock('react', async (original) => ({ ...(await original<object>()), cache: (load: unknown) => load }));
vi.mock('@/stack', () => ({ stackServerApp: {} }));
vi.mock('@/lib/security/database', () => ({ secureDb: { query: db.saved } }));
vi.mock('@/lib/email', async (original) => ({ ...(await original<object>()), domainTakesMail: mail.takes }));
vi.mock('@/lib/db', () => ({
  default: {
    query: async (sql: string) => {
      if (sql.includes('site_settings')) return { rows: [db.settings] };
      if (sql.includes('content_sections')) {
        return {
          rows: [
            {
              section_key: 'about',
              is_visible: true,
              content: { resume_summary: 'General.', resume_targets: [VERSION, { ...VERSION, label: 'Trainer', summary: 'Trains.' }] },
            },
          ],
        };
      }
      return { rows: [] };
    },
  },
}));

import { POST } from '@/app/api/resume/download/route';
import Home from '@/app/page';
import ResumePage from '@/app/resume/page';
import { domainTakesMail as realCheck, normalizeEmail } from '@/lib/email';
import { getSettings } from '@/lib/site-data';

const HOST = 'www.example.test';
let visitor = 0;
const ask = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new NextRequest(`https://${HOST}/api/resume/download`, {
      method: 'POST',
      body: typeof body === 'string' ? body : JSON.stringify(body),
      headers: {
        'content-type': 'application/json',
        host: HOST,
        origin: `https://${HOST}`,
        'x-forwarded-for': `10.0.0.${visitor}`,
        ...headers,
      },
    })
  );

beforeEach(() => {
  visitor += 1;
  vi.stubEnv('DATABASE_URL', 'postgres://test');
  db.saved.mockReset().mockResolvedValue([]);
  db.settings = { id: 1, resume_url: FILE };
  mail.takes.mockReset().mockResolvedValue(true);
});

describe('POST /api/resume/download', () => {
  it('saves the address, then gives the one version that was asked for', async () => {
    const response = await ask({ email: ' Recruiter@Company.com ', version: 'cloud-solution-architect' });
    expect(response.status).toBe(200);
    expect(db.saved).toHaveBeenCalledOnce();
    expect(db.saved.mock.calls[0][1]).toEqual(['recruiter@company.com']);
    const text = await response.text();
    expect(JSON.parse(text)).toMatchObject({ label: VERSION.label, summary: VERSION.summary, headline: VERSION.headline });
    expect(text).not.toContain('Trains.');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('gives the general resume, and the uploaded file', async () => {
    const general = await (await ask({ email: 'a@company.com', version: '' })).json();
    expect(general).toMatchObject({ label: '', summary: 'General.' });
    expect(JSON.stringify(general)).not.toContain('behind the email');
    expect(await (await ask({ email: 'a@company.com', file: true })).json()).toEqual({ url: FILE });
    expect(db.saved).toHaveBeenCalledTimes(2);
  });

  it('gives nothing without a real address', async () => {
    for (const email of [undefined, '', 'name', 'name@company', 'a b@company.com', 'a@b@company.com', { x: 1 }]) {
      const response = await ask({ email, version: '', file: true });
      expect(response.status).toBe(400);
      expect(await response.text()).not.toContain(FILE);
    }
    expect((await ask('not json')).status).toBe(400);
    mail.takes.mockResolvedValue(false);
    expect((await ask({ email: 'a@no-mail.test', version: '' })).status).toBe(400);
    expect(db.saved).not.toHaveBeenCalled();
  });

  it('gives nothing when the address could not be saved', async () => {
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});
    db.saved.mockRejectedValue(new Error('down'));
    const response = await ask({ email: 'a@company.com', version: 'trainer' });
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('Trains.');
  });

  it('saves no address for a version or a file that is not there', async () => {
    db.settings = { id: 1, resume_url: null };
    expect((await ask({ email: 'a@company.com', version: 'pilot' })).status).toBe(404);
    expect((await ask({ email: 'a@company.com', file: true })).status).toBe(404);
    expect(db.saved).not.toHaveBeenCalled();
  });

  it('refuses another site, and a visitor who asks too many times', async () => {
    expect((await ask({ email: 'a@company.com' }, { origin: 'https://evil.example' })).status).toBe(403);
    const codes: number[] = [];
    for (let i = 0; i < 21; i++) codes.push((await ask({ email: 'a@company.com', version: '' })).status);
    expect(codes.slice(0, 20).every((code) => code === 200)).toBe(true);
    expect(codes[20]).toBe(429);
  });
});

describe('what the public pages hold', () => {
  it('says that a resume file exists, and not where it is', async () => {
    expect(await getSettings()).toEqual({ id: 1, has_resume_file: true });
  });

  /** The props that a page gives to its components: this is what reaches the page source. */
  const sent = (page: ReactNode) => {
    const props: object[] = [];
    const walk = (node: ReactNode): void => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!isValidElement<{ children?: ReactNode }>(node)) return;
      const { children, ...rest } = node.props;
      props.push(rest);
      walk(children);
    };
    walk(page);
    return JSON.stringify(props);
  };

  it('gives the button of /resume the names of the versions only', async () => {
    const page = sent(await ResumePage());
    expect(page).toContain('cloud-solution-architect');
    expect(page).not.toContain(VERSION.summary);
    expect(page).not.toContain('behind the email');
    expect(page).not.toContain(FILE);
  });

  it('keeps the versions and the file out of the home page', async () => {
    const page = sent(await Home());
    expect(page).toContain('General.');
    expect(page).not.toContain(VERSION.summary);
    expect(page).not.toContain('behind the email');
    expect(page).not.toContain(FILE);
  });
});

describe('the address check', () => {
  const check = async (records: Record<string, unknown>) => {
    const { domainTakesMail } = await vi.importActual<{ domainTakesMail: typeof realCheck }>('@/lib/email');
    const answer = (name: string) => async () => {
      const value = records[name] ?? 'ENODATA';
      if (typeof value === 'string') throw Object.assign(new Error(value), { code: value });
      return value;
    };
    return domainTakesMail('company.com', {
      resolveMx: answer('mx'),
      resolve4: answer('a'),
      resolve6: answer('aaaa'),
    } as any);
  };

  it('refuses a domain that does not exist or says that it takes no mail', async () => {
    expect(await check({ mx: 'ENOTFOUND', a: 'ENOTFOUND', aaaa: 'ENOTFOUND' })).toBe(false);
    expect(await check({ mx: [{ exchange: '', priority: 0 }], a: ['1.2.3.4'] })).toBe(false);
  });

  it('accepts a mail server, a plain address, and a DNS server that does not answer', async () => {
    expect(await check({ mx: [{ exchange: 'mx.company.com', priority: 1 }] })).toBe(true);
    expect(await check({ a: ['1.2.3.4'] })).toBe(true);
    expect(await check({ mx: 'ETIMEOUT' })).toBe(true);
  });

  it('keeps one form of an address', () => {
    expect(normalizeEmail(' Name.Last+cv@Mail.Company.CO.UK ')).toBe('name.last+cv@mail.company.co.uk');
    expect(normalizeEmail(`${'a'.repeat(250)}@company.com`)).toBeNull();
    expect(normalizeEmail('a@-company.com')).toBeNull();
  });
});
