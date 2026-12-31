import { describe, it, expect, beforeAll } from 'vitest';
import { createRequire } from 'node:module';
import { NextRequest } from 'next/server';
import { upload } from '@vercel/blob/client';
import { middleware } from '@/middleware';
import { SecurityHeadersBuilder } from '@/lib/security/headers';

/**
 * The CMS preview depends on the public page being framable, and the security
 * posture depends on it being framable by *nobody else*. Those two pull in
 * opposite directions, so the exact values are pinned here.
 */
describe('frame policy', () => {
  it('allows same-origin framing by default', () => {
    expect(new SecurityHeadersBuilder().withFrameOptions().build()['X-Frame-Options']).toBe(
      'SAMEORIGIN'
    );
  });

  it('still allows DENY where nothing should frame the response', () => {
    expect(new SecurityHeadersBuilder().withFrameOptions('DENY').build()['X-Frame-Options']).toBe(
      'DENY'
    );
  });

  it('restricts frame-ancestors to self, not to nothing and not to anyone', () => {
    const csp = new SecurityHeadersBuilder().withCSP().build()['Content-Security-Policy'] ?? '';
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).not.toContain('frame-ancestors *');
  });

  it('keeps the rest of the policy locked down', () => {
    const csp = new SecurityHeadersBuilder().withCSP().build()['Content-Security-Policy'] ?? '';
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
  });

  it('lets no page turn text into script', () => {
    const headers = new SecurityHeadersBuilder().withCSP().withXSSProtection().build();
    expect(headers['Content-Security-Policy']).not.toContain('unsafe-eval');
    expect(headers['Content-Security-Policy']).not.toContain('credly.com');
    expect(headers['X-XSS-Protection']).toBe('0');
  });

  it('gives eval to the pages with Stack Auth, and to no other', () => {
    const allows = (path: string) =>
      middleware(new NextRequest(`https://www.suzarilshah.uk${path}`))
        .headers.get('Content-Security-Policy')
        ?.includes("'unsafe-eval'");
    for (const path of ['/admin', '/admin/hero', '/handler/sign-in']) expect(allows(path)).toBe(true);
    for (const path of ['/', '/faq', '/resume', '/work/octo-8', '/administrator', '/api/upload']) expect(allows(path)).toBe(false);
  });
});

const SITE = 'https://www.suzarilshah.uk';

const policyOf = (path: string) =>
  middleware(new NextRequest(`${SITE}${path}`)).headers.get('Content-Security-Policy') ?? '';

/**
 * Does `connect-src` of this policy let a page of the site call this address?
 *
 * The rule for a path is the one of the browser: a source that ends in "/"
 * allows each address below it, and any other path must be equal. The query is
 * not part of the test.
 */
function connectAllowed(policy: string, address: string): boolean {
  const target = new URL(address);
  const sources =
    policy
      .split(';')
      .map((directive) => directive.trim().split(/\s+/))
      .find(([name]) => name === 'connect-src')
      ?.slice(1) ?? [];
  return sources.some((source) => {
    if (source === "'self'") return target.origin === SITE;
    const parts = /^(https?):\/\/(\*\.)?([^/:]+)(?::(\d+|\*))?(\/.*)?$/.exec(source);
    if (!parts) return false;
    const [, scheme, wildcard, host, port, path] = parts;
    if (target.protocol !== `${scheme}:`) return false;
    if (wildcard ? !target.hostname.endsWith(`.${host}`) : target.hostname !== host) return false;
    if (port !== '*' && (port ?? '') !== target.port) return false;
    if (!path) return true;
    return path.endsWith('/') ? target.pathname.startsWith(path) : target.pathname === path;
  });
}

interface SentRequest {
  origin: string;
  path: string;
  headers?: Record<string, string> | string[];
}

/**
 * The addresses that the installed blob client calls for one upload.
 *
 * Nothing leaves this computer: a mock agent of undici (the transport of the
 * client in Node) answers each request and keeps its address. The address
 * comes from the package, not from this file, so a package update that moves
 * the upload fails the tests below.
 */
async function blobClientAddresses(multipart: boolean): Promise<string[]> {
  const blobRequire = createRequire(createRequire(import.meta.url).resolve('@vercel/blob'));
  const { MockAgent, getGlobalDispatcher, setGlobalDispatcher } = blobRequire('undici');
  const before = getGlobalDispatcher();
  const agent = new MockAgent();
  agent.disableNetConnect();
  setGlobalDispatcher(agent);

  const addresses: string[] = [];
  const stored = {
    url: 'https://teststore.public.blob.vercel-storage.com/settings/proof.png',
    downloadUrl: 'https://teststore.public.blob.vercel-storage.com/settings/proof.png?download=1',
    pathname: 'settings/proof.png',
    contentType: 'image/png',
    contentDisposition: 'inline; filename="proof.png"',
    etag: '"proof"',
  };
  const answer = (request: SentRequest) => {
    const address = `${request.origin}${request.path}`;
    if (address === `${SITE}/api/upload`) return { clientToken: 'vercel_blob_client_teststore_dGVzdA==' };
    addresses.push(address);
    const pairs = Array.isArray(request.headers)
      ? request.headers.reduce<[string, string][]>(
          (all, value, index, list) => (index % 2 ? all : [...all, [value, list[index + 1]]]),
          []
        )
      : Object.entries(request.headers ?? {});
    const step = pairs.find(([name]) => name.toLowerCase() === 'x-mpu-action')?.[1];
    if (step === 'create') return { key: 'settings/proof.png', uploadId: 'proof' };
    if (step === 'upload') return { etag: '"part"' };
    return stored;
  };
  agent
    .get(/.*/)
    .intercept({ path: () => true, method: () => true })
    .reply(200, answer, { headers: { 'content-type': 'application/json' } })
    .persist();

  try {
    await upload('settings/proof.png', new Blob(['proof'], { type: 'image/png' }), {
      access: 'public',
      contentType: 'image/png',
      handleUploadUrl: `${SITE}/api/upload`,
      multipart,
    });
  } finally {
    setGlobalDispatcher(before);
    await agent.close();
  }
  return addresses;
}

describe('upload policy', () => {
  let single: string[] = [];
  let inParts: string[] = [];

  beforeAll(async () => {
    single = await blobClientAddresses(false);
    inParts = await blobClientAddresses(true);
  });

  it('reads the upload addresses from the installed blob client', () => {
    expect(single).toHaveLength(1);
    // Start, one part, end.
    expect(inParts).toHaveLength(3);
  });

  it('lets the CMS send a file to the blob address', () => {
    for (const path of ['/admin/settings', '/admin/projects']) {
      for (const address of [...single, ...inParts]) {
        expect(connectAllowed(policyOf(path), address), `${path} to ${address}`).toBe(true);
      }
    }
  });

  it('gives the blob address to the CMS, and to no other page', () => {
    for (const path of ['/', '/faq', '/resume', '/work/octo-8', '/handler/sign-in', '/administrator', '/api/upload']) {
      for (const address of [...single, ...inParts]) {
        expect(connectAllowed(policyOf(path), address), `${path} to ${address}`).toBe(false);
      }
    }
  });

  it('allows the blob address only, not the rest of its host', () => {
    const policy = policyOf('/admin/settings');
    for (const address of ['https://vercel.com/', 'https://vercel.com/api/user', 'https://vercel.com/api/blobs']) {
      expect(connectAllowed(policy, address), address).toBe(false);
    }
  });
});
