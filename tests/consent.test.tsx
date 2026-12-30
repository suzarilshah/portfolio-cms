import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stopClarity } from '@/lib/analytics';
import ConsentNotice from '@/app/components/ConsentNotice';
import Footer from '@/app/components/Footer';
import {
  CONSENT_EVENT,
  CONSENT_KEY,
  analyticsCookieNames,
  analyticsGate,
  consentText,
  parseConsent,
  readConsent,
  resetConsentMemory,
  writeConsent,
} from '@/lib/consent';

/** A storage that keeps what it is given, as localStorage does. */
function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

/** A storage that throws, as Safari does in a private window. */
const brokenStorage = {
  getItem: () => {
    throw new Error('denied');
  },
  setItem: () => {
    throw new Error('denied');
  },
};

function gate(answer: () => 'granted' | 'denied' | null) {
  const target = new EventTarget();
  const start = vi.fn();
  const stop = vi.fn();
  const off = analyticsGate(target, answer, start, stop);
  // A `storage` event from another tab names the key that changed.
  const fire = (type: string) =>
    target.dispatchEvent(type === 'storage' ? Object.assign(new Event(type), { key: CONSENT_KEY }) : new Event(type));
  return { start, stop, off, fire };
}

beforeEach(() => resetConsentMemory());

describe('the saved answer', () => {
  it('reads only the two answers it writes', () => {
    expect(parseConsent('granted')).toBe('granted');
    expect(parseConsent('denied')).toBe('denied');
    for (const other of ['', 'yes', 'true', 'GRANTED', null, undefined, 1, {}]) {
      expect(parseConsent(other)).toBeNull();
    }
  });

  it('keeps an answer in the browser', () => {
    const storage = fakeStorage();
    expect(readConsent(storage)).toBeNull();
    writeConsent('denied', storage);
    expect(storage.getItem(CONSENT_KEY)).toBe('denied');
    expect(readConsent(storage)).toBe('denied');
  });

  it('ignores a saved value that it did not write', () => {
    expect(readConsent(fakeStorage({ [CONSENT_KEY]: 'maybe' }))).toBeNull();
  });

  it('keeps the answer for the visit when the browser refuses storage', () => {
    expect(readConsent(brokenStorage)).toBeNull();
    expect(() => writeConsent('granted', brokenStorage)).not.toThrow();
    expect(readConsent(brokenStorage)).toBe('granted');
  });
});

describe('an answer that the browser cannot save', () => {
  it('wins over an older saved answer', () => {
    // The browser reads the old "Allow" but refuses the new write.
    const stale = { getItem: () => 'granted', setItem: () => { throw new Error('quota'); } };
    writeConsent('denied', stale);
    expect(readConsent(stale)).toBe('denied');
  });

  it('does not hide a later answer from another tab when the save worked', () => {
    const storage = fakeStorage();
    writeConsent('granted', storage);
    storage.setItem(CONSENT_KEY, 'denied');
    expect(readConsent(storage)).toBe('denied');
  });
});

describe('when analytics starts', () => {
  it('does not start before an answer, whatever the visitor does', () => {
    const { start, fire } = gate(() => null);
    for (const type of ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart']) fire(type);
    expect(start).not.toHaveBeenCalled();
  });

  it('does not start after "No, thanks"', () => {
    const { start, fire } = gate(() => 'denied');
    fire('scroll');
    fire(CONSENT_EVENT);
    expect(start).not.toHaveBeenCalled();
  });

  it('waits for the first input when the answer was "Allow" on an earlier visit', () => {
    const { start, fire } = gate(() => 'granted');
    expect(start).not.toHaveBeenCalled();
    fire('scroll');
    fire('keydown');
    expect(start).toHaveBeenCalledOnce();
  });

  it('starts at once when the visitor presses "Allow"', () => {
    let answer: 'granted' | null = null;
    const { start, fire } = gate(() => answer);
    fire('scroll');
    answer = 'granted';
    fire(CONSENT_EVENT);
    fire('scroll');
    expect(start).toHaveBeenCalledOnce();
  });

  it('stops when the visitor changes the answer to "No, thanks"', () => {
    let answer: 'granted' | 'denied' = 'granted';
    const { start, stop, fire } = gate(() => answer);
    fire('scroll');
    answer = 'denied';
    fire(CONSENT_EVENT);
    fire('scroll');
    expect(start).toHaveBeenCalledOnce();
    expect(stop).toHaveBeenCalledOnce();
  });

  it('does not call stop for a "No" when nothing started', () => {
    let answer: 'denied' | null = null;
    const { stop, fire } = gate(() => answer);
    answer = 'denied';
    fire(CONSENT_EVENT);
    expect(stop).not.toHaveBeenCalled();
  });

  it('reads the answer again on the first input: another tab can change it', () => {
    let answer: 'granted' | 'denied' = 'granted';
    const { start, fire } = gate(() => answer);
    answer = 'denied';
    fire('scroll');
    expect(start).not.toHaveBeenCalled();
  });

  it('stops when another tab changes the answer to "No, thanks"', () => {
    let answer: 'granted' | 'denied' = 'granted';
    const { start, stop, fire } = gate(() => answer);
    fire('scroll');
    answer = 'denied';
    fire('storage');
    expect(start).toHaveBeenCalledOnce();
    expect(stop).toHaveBeenCalledOnce();
  });

  it('stops when the saved answer is removed', () => {
    let answer: 'granted' | null = 'granted';
    const { stop, fire } = gate(() => answer);
    fire('scroll');
    answer = null;
    fire('storage');
    expect(stop).toHaveBeenCalledOnce();
  });

  it('starts when another tab says "Allow"', () => {
    let answer: 'granted' | null = null;
    const { start, fire } = gate(() => answer);
    answer = 'granted';
    fire('storage');
    expect(start).toHaveBeenCalledOnce();
  });

  it('ignores a storage change of another key', () => {
    const target = new EventTarget();
    const start = vi.fn();
    let answer: 'granted' | null = null;
    analyticsGate(target, () => answer, start, vi.fn());
    answer = 'granted';
    target.dispatchEvent(Object.assign(new Event('storage'), { key: 'theme' }));
    expect(start).not.toHaveBeenCalled();
  });

  it('listens to nothing after it is removed', () => {
    let answer: 'granted' | null = 'granted';
    const { start, off, fire } = gate(() => answer);
    off();
    fire('scroll');
    fire(CONSENT_EVENT);
    expect(start).not.toHaveBeenCalled();
  });
});

describe('the cookies that "No, thanks" removes', () => {
  it('names the cookies of the two tools and no other', () => {
    const cookie = 'theme=dark; _ga=GA1.1.1; _ga_XBTJFT2XMT=GS2.1; _clck=a; _clsk=b; _gaexp=1; stack-access=x';
    expect(analyticsCookieNames(cookie)).toEqual(['_ga', '_ga_XBTJFT2XMT', '_clck', '_clsk']);
    expect(analyticsCookieNames('')).toEqual([]);
  });
});

describe('the words of the notice', () => {
  it('names only the tools that the site loads', () => {
    expect(consentText({ analytics: true, recording: true })).toMatch(/Google Analytics.*Microsoft Clarity.*Both set cookies/);
    expect(consentText({ analytics: true, recording: false })).not.toMatch(/Clarity/);
    expect(consentText({ analytics: false, recording: true })).not.toMatch(/Google/);
    expect(consentText({ analytics: false, recording: false })).toBe('');
  });

  it('says that nothing loads before the answer', () => {
    expect(consentText({ analytics: true, recording: true })).toMatch(/Nothing loads before you answer\.$/);
  });
});

describe('the notice on the page', () => {
  it('is not in the HTML that the server sends', () => {
    // A crawler reads no notice, and the page does not move when it shows.
    expect(renderToStaticMarkup(<ConsentNotice analytics recording />)).toBe('');
    expect(renderToStaticMarkup(<ConsentNotice analytics={false} recording={false} />)).toBe('');
  });

  it('loads with every page, so it does not import Framer Motion', () => {
    expect(readFileSync('app/components/ConsentNotice.tsx', 'utf8')).not.toMatch(/from 'framer-motion'/);
  });

  it('gives the two answers the same button', () => {
    const source = readFileSync('app/components/ConsentNotice.tsx', 'utf8');
    expect(source.match(/className=\{ANSWER\}/g)).toHaveLength(2);
    expect(source).toMatch(/No, thanks/);
    expect(source).toMatch(/Allow/);
  });

  it('has a way back in the footer', () => {
    const html = renderToStaticMarkup(<Footer />);
    expect(html).toMatch(/<button[^>]*>Cookie settings<\/button>/);
  });
});

describe('"No, thanks" after "Allow"', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('stops Clarity, and does not only deny its cookies', () => {
    // Measured on the live site: with the consent call alone, Clarity kept
    // sending the recording, without cookies, until the visitor left the page.
    const clarity = vi.fn();
    vi.stubGlobal('window', { clarity });
    stopClarity();
    expect(clarity.mock.calls).toEqual([
      ['consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' }],
      ['stop'],
    ]);
  });

  it('does nothing when Clarity never loaded', () => {
    vi.stubGlobal('window', {});
    expect(() => stopClarity()).not.toThrow();
  });
});

describe('the analytics loader', () => {
  it('starts through the gate, not on its own', () => {
    const source = readFileSync('lib/analytics.tsx', 'utf8');
    expect(source).toMatch(/analyticsGate\(/);
    // The only calls of the two starters are inside the gate's start function.
    expect(source.match(/startGoogleAnalytics\(/g)).toHaveLength(2);
    expect(source.match(/startClarity\(/g)).toHaveLength(2);
  });
});
