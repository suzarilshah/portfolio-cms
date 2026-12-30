/**
 * The visitor's answer to the cookie notice.
 *
 * Google Analytics and Microsoft Clarity set cookies, and Clarity records how a
 * visitor uses a page. So neither loads before the visitor says yes
 * (`analyticsGate`). The answer stays in the browser, in localStorage: the notice
 * itself sets no cookie, and the server never reads the answer, so each public
 * page stays cached.
 */
export type Consent = 'granted' | 'denied';

export const CONSENT_KEY = 'analytics-consent';
/** Sent on `window` after the visitor answers. */
export const CONSENT_EVENT = 'consent:answer';
/** Sent on `window` by "Cookie settings" in the footer: show the notice again. */
export const CONSENT_OPEN_EVENT = 'consent:open';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * The answer for this visit when the browser refused to save it (a private
 * window, a full store). It is then newer than anything the store holds.
 */
let memory: Consent | null = null;

export function resetConsentMemory() {
  memory = null;
}

export function parseConsent(value: unknown): Consent | null {
  return value === 'granted' || value === 'denied' ? value : null;
}

function browserStorage(): Store | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    // Reading the property itself throws when the browser blocks storage.
    return undefined;
  }
}

export function readConsent(storage: Store | undefined = browserStorage()): Consent | null {
  if (memory) return memory;
  try {
    return parseConsent(storage?.getItem(CONSENT_KEY));
  } catch {
    return null;
  }
}

export function writeConsent(answer: Consent, storage: Store | undefined = browserStorage()) {
  try {
    if (!storage) throw new Error('no storage');
    storage.setItem(CONSENT_KEY, answer);
    // Saved: the store is the one source, so an answer from another tab shows here.
    memory = null;
  } catch {
    // Not saved: the answer lasts for this visit, and the notice shows again next time.
    memory = answer;
  }
}

/**
 * The words under the title. They name only the tools that this site loads, so
 * the notice stays true when the owner removes one of the two IDs.
 */
export function consentText({ analytics, recording }: { analytics: boolean; recording: boolean }): string {
  const tools = [
    analytics && 'Google Analytics counts visits.',
    recording && 'Microsoft Clarity records clicks and scrolling.',
  ].filter(Boolean);
  if (tools.length === 0) return '';
  const cookies = tools.length === 2 ? 'Both set cookies.' : 'It sets cookies.';
  return [...tools, cookies, 'Nothing loads before you answer.'].join(' ');
}

const FIRST_INPUT = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'] as const;

/**
 * Decides when the analytics scripts start and stop. Returns its own remover.
 *
 * - No answer, or "No, thanks": nothing starts, whatever the visitor does.
 * - "Allow" on an earlier visit: `start` runs on the first input. The scripts are
 *   about 200 KB, and this keeps them out of the first paint.
 * - "Allow" now: `start` runs at once. The press is the first input.
 * - A change to "No, thanks" after a start: `stop` runs.
 * - The answer can change in another tab. The browser then sends `storage`
 *   here, and the gate reads the answer again before each start.
 */
export function analyticsGate(
  target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>,
  answer: () => Consent | null,
  start: () => void,
  stop: () => void
): () => void {
  let running = false;
  let waiting = false;

  const wait = () => {
    if (waiting) return;
    waiting = true;
    FIRST_INPUT.forEach((type) => target.addEventListener(type, run, { passive: true }));
  };
  const unwait = () => {
    if (!waiting) return;
    waiting = false;
    FIRST_INPUT.forEach((type) => target.removeEventListener(type, run));
  };
  function run() {
    unwait();
    if (running || answer() !== 'granted') return;
    running = true;
    start();
  }
  const onAnswer = () => {
    if (answer() === 'granted') return run();
    unwait();
    // "No, thanks", or the saved answer is gone: both end the yes.
    if (running) {
      running = false;
      stop();
    }
  };
  const onStorage = (event: Event) => {
    // `key` is null when the whole store was cleared.
    const key = (event as StorageEvent).key;
    if (key == null || key === CONSENT_KEY) onAnswer();
  };

  if (answer() === 'granted') wait();
  target.addEventListener(CONSENT_EVENT, onAnswer);
  target.addEventListener('storage', onStorage);

  return () => {
    unwait();
    target.removeEventListener(CONSENT_EVENT, onAnswer);
    target.removeEventListener('storage', onStorage);
  };
}

/** The first-party cookies of the two tools, by name, from a `document.cookie` text. */
export function analyticsCookieNames(cookie: string): string[] {
  return cookie
    .split(';')
    .map((pair) => pair.split('=')[0].trim())
    .filter((name) => /^(_ga|_ga_[A-Za-z0-9]+|_gid|_clck|_clsk)$/.test(name));
}
