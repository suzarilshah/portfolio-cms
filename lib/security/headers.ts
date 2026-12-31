import { NextResponse } from 'next/server';

export interface SecurityHeaders {
  'Content-Security-Policy'?: string;
  'X-Frame-Options'?: string;
  'X-Content-Type-Options'?: string;
  'Referrer-Policy'?: string;
  'Permissions-Policy'?: string;
  'Strict-Transport-Security'?: string;
  'X-XSS-Protection'?: string;
}

/**
 * Where the browser client of `@vercel/blob` sends a file. The "/" at the end
 * is necessary: it allows the addresses below this one (`/api/blob/?pathname=…`
 * and `/api/blob/mpu?…`), and nothing more of vercel.com.
 */
const BLOB_UPLOAD_SOURCE = 'https://vercel.com/api/blob/';

export class SecurityHeadersBuilder {
  private headers: SecurityHeaders = {};

  /**
   * Content Security Policy.
   *
   * `allowEval` is for the sign-in and admin pages: Stack Auth builds code from
   * text and stops without it. The development server needs it for React
   * Refresh. A public page never gets it.
   *
   * `allowUpload` is for the admin pages: the browser client of `@vercel/blob`
   * sends each file, in one request or in parts, to an address below
   * `BLOB_UPLOAD_SOURCE`. Without it the browser refuses the upload, and the
   * client tries again with no message. A public page uploads nothing.
   */
  withCSP({ allowEval = process.env.NODE_ENV === 'development', allowUpload = false } = {}): this {
    const csp = [
      "default-src 'self'",
      // googletagmanager / clarity.ms: GA4 and Microsoft Clarity. Without
      // these the analytics tags were configured but silently blocked.
      `script-src 'self' 'unsafe-inline'${allowEval ? " 'unsafe-eval'" : ''} https://*.stack.inc https://*.stack-auth.com https://www.googletagmanager.com https://www.clarity.ms https://*.clarity.ms`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.stack.inc https://*.stack-auth.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: https: blob:",
      `connect-src 'self' https://*.blob.vercel-storage.com https://*.vercel-storage.com https://*.stack.inc https://*.stack-auth.com https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://*.clarity.ms https://c.bing.com${allowUpload ? ` ${BLOB_UPLOAD_SOURCE}` : ''}`,
      "frame-src 'self' https://*.stack.inc https://*.stack-auth.com",
      // The CMS previews the live page in an iframe, so the page must be
      // framable — but only by us. This is the modern half of the pair with
      // X-Frame-Options below; both say the same thing for old and new agents.
      "frame-ancestors 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "upgrade-insecure-requests"
    ].join('; ');

    this.headers['Content-Security-Policy'] = csp;
    return this;
  }

  /**
   * Clickjacking protection.
   *
   * SAMEORIGIN rather than DENY: the CMS preview frames the public page. That
   * is not a weakening of the clickjacking posture — a same-origin frame can
   * only be opened by our own pages, and the only page that does is behind
   * the admin allowlist. API responses keep DENY, since nothing should ever
   * frame those.
   */
  withFrameOptions(value: 'DENY' | 'SAMEORIGIN' = 'SAMEORIGIN'): this {
    this.headers['X-Frame-Options'] = value;
    return this;
  }

  // MIME type sniffing protection
  withContentTypeOptions(): this {
    this.headers['X-Content-Type-Options'] = 'nosniff';
    return this;
  }

  // Referrer policy
  withReferrerPolicy(): this {
    this.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin';
    return this;
  }

  // Permissions policy
  withPermissionsPolicy(): this {
    this.headers['Permissions-Policy'] = [
      'camera=()',
      'microphone=()',
      'geolocation=()',
      'payment=()',
      'usb=()',
      'magnetometer=()',
      'gyroscope=()',
      'accelerometer=()'
    ].join(', ');
    return this;
  }

  // HSTS (HTTPS only)
  withHSTS(): this {
    this.headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains; preload';
    return this;
  }

  // Off, on purpose. This filter of old browsers could be used to break a page,
  // and the policy above does its work in a browser of today.
  withXSSProtection(): this {
    this.headers['X-XSS-Protection'] = '0';
    return this;
  }

  // Build headers object
  build(): SecurityHeaders {
    return { ...this.headers };
  }

  // Apply headers to NextResponse
  apply(response: NextResponse): NextResponse {
    Object.entries(this.headers).forEach(([key, value]) => {
      if (value) {
        response.headers.set(key, value);
      }
    });
    return response;
  }
}

// Default security headers for API routes
export function addDefaultSecurityHeaders(response: NextResponse): NextResponse {
  return new SecurityHeadersBuilder()
    .withFrameOptions('DENY')
    .withContentTypeOptions()
    .withReferrerPolicy()
    .withPermissionsPolicy()
    .withXSSProtection()
    .apply(response);
}

// Full security headers for web pages
export function addFullSecurityHeaders(
  response: NextResponse,
  csp?: { allowEval?: boolean; allowUpload?: boolean }
): NextResponse {
  return new SecurityHeadersBuilder()
    .withCSP(csp)
    .withFrameOptions()
    .withContentTypeOptions()
    .withReferrerPolicy()
    .withPermissionsPolicy()
    .withXSSProtection()
    .apply(response);
}

// CORS configuration
export interface CORSConfig {
  origins?: string[];
  methods?: string[];
  headers?: string[];
  credentials?: boolean;
}

/**
 * Allow a cross-origin caller only if its origin is listed.
 *
 * The header takes a single origin, so the request's own origin is echoed
 * back. Sending the whole list, as this once did, matches no browser.
 */
export function addCORSHeaders(
  response: NextResponse,
  requestOrigin: string | null,
  config: CORSConfig = {}
): NextResponse {
  const {
    origins = ['https://www.suzarilshah.uk', 'https://suzarilshah.uk'],
    methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    headers = ['Content-Type', 'Authorization', 'X-Requested-With'],
    credentials = true
  } = config;

  // The answer depends on Origin, so a shared cache must key on it.
  response.headers.append('Vary', 'Origin');
  if (!requestOrigin || !origins.includes(requestOrigin)) return response;

  response.headers.set('Access-Control-Allow-Origin', requestOrigin);
  response.headers.set('Access-Control-Allow-Methods', methods.join(', '));
  response.headers.set('Access-Control-Allow-Headers', headers.join(', '));
  
  if (credentials) {
    response.headers.set('Access-Control-Allow-Credentials', 'true');
  }

  return response;
}
