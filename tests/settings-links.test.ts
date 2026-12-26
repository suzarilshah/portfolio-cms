import { describe, it, expect } from 'vitest';
import { SecurityValidator } from '@/lib/security/validation';

/** The rule for nav and footer links, and for the hero buttons. */
const linkHref = (value: unknown) =>
  SecurityValidator.isLinkHref(value as string) ? value : '';

describe('nav and footer hrefs', () => {
  it('accepts same-page fragments', () => {
    expect(linkHref('#projects')).toBe('#projects');
    expect(linkHref('#about-me')).toBe('#about-me');
  });

  it('accepts absolute external links', () => {
    expect(linkHref('https://blog.suzarilshah.uk')).toBe('https://blog.suzarilshah.uk');
  });

  it.each([
    ['a bare hash, which scrolls nowhere', '#'],
    ['a relative path, which is not a section', '/about'],
    ['a protocol-relative URL', '//evil.example'],
    ['javascript:', 'javascript:alert(1)'],
    ['data:', 'data:text/html,<script>x</script>'],
    ['an empty string', ''],
    ['a number', 42],
  ])('rejects %s', (_label, value) => {
    expect(linkHref(value)).toBe('');
  });

  // The two dead footer links on the live site were both exactly "#".
  it('would have dropped the dead Privacy Policy link', () => {
    expect(linkHref('#')).toBe('');
  });
});
