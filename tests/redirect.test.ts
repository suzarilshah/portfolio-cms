import { describe, expect, it } from 'vitest';
import { safeRedirectPath } from '@/lib/security/redirect';

describe('safeRedirectPath', () => {
  it('keeps a path on this site, with its query and fragment', () => {
    expect(safeRedirectPath('/admin')).toBe('/admin');
    expect(safeRedirectPath('/admin/hero?tab=2#top')).toBe('/admin/hero?tab=2#top');
  });

  // router.push sends a javascript: URL to location.assign, which runs it with
  // the site's origin: the owner's session, and so every CMS write.
  it('refuses a script URL', () => {
    for (const value of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', ' javascript:alert(1)', 'data:text/html,x', 'vbscript:x']) {
      expect(safeRedirectPath(value)).toBe('/admin');
    }
  });

  it('refuses another site, however it is written', () => {
    for (const value of [
      'https://evil.test',
      '//evil.test',
      '/\\evil.test',
      '\\\\evil.test',
      '/\t/evil.test',
      'evil.test',
      '/admin\nLocation: https://evil.test',
    ]) {
      expect(safeRedirectPath(value)).toBe('/admin');
    }
  });

  it('keeps an encoded character: the browser does not decode it', () => {
    expect(safeRedirectPath('/%09/evil.test')).toBe('/%09/evil.test');
  });

  it('uses the fallback for nothing', () => {
    expect(safeRedirectPath(null)).toBe('/admin');
    expect(safeRedirectPath('')).toBe('/admin');
    expect(safeRedirectPath(undefined, '/')).toBe('/');
  });
});
