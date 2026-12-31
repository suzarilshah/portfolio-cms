import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { discardAllowed, leavesScreen } from '@/app/admin/components/unsaved';

const HERE = 'https://www.example.com/admin/hero';

// A click on a link is the one way out of a screen that the browser does not
// guard: Next changes the page without a reload, so `beforeunload` is silent.
describe('a link that leaves the screen', () => {
  it.each([
    ['another CMS screen', '/admin/about'],
    ['the overview', '/admin'],
    ['the public site', '/'],
    ['a full address on this site', 'https://www.example.com/admin/settings'],
  ])('%s', (_name, href) => {
    expect(leavesScreen(href, HERE)).toBe(true);
  });
});

describe('a link that does not leave the screen', () => {
  it.each([
    ['the same screen', '/admin/hero'],
    ['a place on the same screen', '#credentials'],
    ['the same screen with a fragment', '/admin/hero#top'],
    // The form stays on screen, so nothing is lost.
    ['the same screen with another query', '/admin/hero?tab=2'],
    ['no address', null],
    ['an empty address', ''],
    ['a mail link', 'mailto:someone@example.com'],
    ['a telephone link', 'tel:+60123456789'],
    ['a script link', 'javascript:void(0)'],
    // The browser asks for these itself, with `beforeunload`.
    ['another site', 'https://other.example.org/'],
  ])('%s', (_name, href) => {
    expect(leavesScreen(href, HERE)).toBe(false);
  });

  it('a link that opens a new tab', () => {
    expect(leavesScreen('/admin/about', HERE, { target: '_blank' })).toBe(false);
    expect(leavesScreen('/admin/about', HERE, { target: '_self' })).toBe(true);
  });

  it('a click with a key that opens a new tab or window', () => {
    expect(leavesScreen('/admin/about', HERE, { modified: true })).toBe(false);
  });

  it('a download', () => {
    expect(leavesScreen('/admin/export.csv', HERE, { download: true })).toBe(false);
  });
});

describe('the question before a form is replaced', () => {
  it('does not ask when nothing changed', () => {
    let asked = 0;
    expect(discardAllowed(false, () => (asked += 1, false))).toBe(true);
    expect(asked).toBe(0);
  });

  it('asks one time when there is unsaved work, and obeys the answer', () => {
    let asked = 0;
    expect(discardAllowed(true, () => (asked += 1, false))).toBe(false);
    expect(discardAllowed(true, () => (asked += 1, true))).toBe(true);
    expect(asked).toBe(2);
  });
});

// Each screen that holds unsaved work uses the one guard.
describe('screens with unsaved work', () => {
  const source = (path: string) => readFileSync(join(__dirname, '..', 'app', 'admin', path), 'utf8');

  it.each([
    'components/SectionEditor.tsx',
    'sections/page.tsx',
    'settings/SettingsForm.tsx',
    'projects/page.tsx',
  ])('%s warns before the work is lost', (path) => {
    expect(source(path)).toMatch(/useUnsavedWarning\(/);
  });

  it('only the guard listens for the browser leaving', () => {
    for (const path of ['components/SectionEditor.tsx', 'sections/page.tsx', 'settings/SettingsForm.tsx', 'projects/page.tsx']) {
      expect(source(path)).not.toContain("'beforeunload'");
    }
  });

  it('the project form asks before another project replaces it', () => {
    const page = source('projects/page.tsx');
    expect(page).toMatch(/const handleEdit = [^]*?discardAllowed\(/);
    expect(page).toMatch(/const handleAdd = [^]*?discardAllowed\(/);
    expect(page).toMatch(/const handleCancel = [^]*?discardAllowed\(/);
  });
});
