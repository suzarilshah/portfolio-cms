import { describe, expect, it } from 'vitest';
import { SecurityValidator } from '@/lib/security/validation';

const clean = (value: string) => SecurityValidator.sanitizeHtml(value);

describe('CMS text cleaning', () => {
  // Each of these lost words on save, and the editor still said "Published".
  it('does not change ordinary text', () => {
    for (const text of [
      'Cut p95 latency to <200 ms and kept uptime >99.9%',
      'configuration = strict',
      'JavaScript: 5 years',
      'Region = APAC, version = 2',
      'a < b and c > d',
      'Rated 5/5 <3',
      'R&D, C++ & C#',
      'Promise<T> and Map<K, V>',
      'List<String> to Vec<u8>',
      'x <y and z> w',
      'ping <address> and wait <time> seconds',
      'kubectl get <resource> --output <data>',
    ]) {
      expect(clean(text)).toBe(text);
    }
  });

  it('removes markup that somebody pasted', () => {
    expect(clean('MVP <b>2024</b>')).toBe('MVP 2024');
    expect(clean('<p>Hello <a href="https://x.example">world</a></p>')).toBe('Hello world');
    expect(clean('before<!-- note -->after')).toBe('beforeafter');
    expect(clean('<dl><dt>Role</dt><dd>Engineer</dd></dl>')).toBe('RoleEngineer');
    expect(clean('<figure><figcaption>Team photo</figcaption></figure>')).toBe('Team photo');
    expect(clean('Press <kbd>Ctrl</kbd>, see <cite class="x">the guide</cite><wbr>')).toBe('Press Ctrl, see the guide');
    expect(clean('<table><colgroup><col></colgroup><tfoot><tr><td>9</td></tr></tfoot></table>')).toBe('9');
    expect(clean('<fieldset><legend>Plan</legend></fieldset> <mark>new</mark> <del>old</del><ins>now</ins>')).toBe('Plan new oldnow');
  });

  it('removes an element that can run or load something, closed or not', () => {
    expect(clean('<script>alert(1)</script>Cloud')).toBe('Cloud');
    expect(clean('<img src=x onerror=alert(1)>')).toBe('');
    expect(clean('x<iframe src=//evil.test')).toBe('x');
    expect(clean('<ScRiPt src=//evil.test>')).toBe('');
  });

  it('removes control characters and keeps line breaks', () => {
    expect(clean('one\u0000\u0007two\nthree\tfour')).toBe('onetwo\nthree\tfour');
  });
});
