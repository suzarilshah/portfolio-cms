import { readFileSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import Footer from '@/app/components/Footer';
import { copyrightYear } from '@/lib/dates';

/**
 * The footer is drawn two times: on the server, and again in the browser when
 * the page starts. The two must write the same text, or React gives error 418
 * and draws the text again. The server has UTC time and the browser has the
 * time of the visitor, so a year from the clock differs for some hours at each
 * new year (and for as long as a stored page is older than the year).
 */

const text = (html: string) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

afterEach(() => {
  vi.useRealTimers();
});

describe('the year in the footer', () => {
  it('is the year that the page gives', () => {
    expect(text(renderToStaticMarkup(<Footer year={2026} />))).toContain('© 2026 SUZARIL SHAH');
  });

  it('is the same on the server and in a browser with a later clock', () => {
    vi.useFakeTimers();

    vi.setSystemTime(new Date('2026-06-15T12:00:00Z'));
    const onTheServer = renderToStaticMarkup(<Footer year={copyrightYear()} />);

    vi.setSystemTime(new Date('2031-06-15T12:00:00Z'));
    const inTheBrowser = renderToStaticMarkup(<Footer year={2026} />);

    expect(inTheBrowser).toBe(onTheServer);
    expect(text(inTheBrowser)).toContain('© 2026');
  });

  it('is the UTC year, whatever the time zone of the server', () => {
    expect(copyrightYear(new Date('2026-12-31T23:59:59Z'))).toBe(2026);
    expect(copyrightYear(new Date('2027-01-01T00:00:00Z'))).toBe(2027);
    // 02:00 on 1 January in Kuala Lumpur.
    expect(copyrightYear(new Date('2027-01-01T02:00:00+08:00'))).toBe(2026);
  });
});

describe('a page with a footer', () => {
  const PAGES = ['app/page.tsx', 'app/faq/page.tsx', 'app/resume/page.tsx', 'app/work/[slug]/page.tsx'];

  it.each(PAGES)('%s gives the year from the server', (file) => {
    const source = readFileSync(path.resolve(import.meta.dirname, '..', file), 'utf8');
    const footers = source.match(/<Footer\b[^>]*\/>/g) ?? [];

    expect(footers.length).toBeGreaterThan(0);
    for (const footer of footers) expect(footer).toContain('year={copyrightYear()}');
    // A page that is drawn in the browser would read the clock of the visitor.
    expect(source).not.toMatch(/^\s*['"]use client['"]/);
  });

  it('has a footer that does not read the clock', () => {
    const source = readFileSync(path.resolve(import.meta.dirname, '..', 'app/components/Footer.tsx'), 'utf8');
    expect(source).not.toMatch(/new Date\(|Date\.now\(/);
  });
});
