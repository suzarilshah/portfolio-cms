const BASE = 'https://site.invalid';

/**
 * Where to send somebody after sign-in: a path on this site, or the fallback.
 *
 * The value comes from the address bar. `router.push` gives a `javascript:` URL
 * to the browser, which runs it with the owner's session, and gives any other
 * absolute URL a redirect to another site.
 */
export function safeRedirectPath(value: string | null | undefined, fallback = '/admin'): string {
  if (!value || !/^\/[^/\\]/.test(value) && value !== '/') return fallback;
  // A tab or a line break inside a URL is dropped by the browser: "/\t/x" is "//x".
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return fallback;

  try {
    const url = new URL(value, BASE);
    if (url.origin !== BASE) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
