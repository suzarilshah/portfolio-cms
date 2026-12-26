import { describe, it, expect } from 'vitest';
import robots from '@/app/robots';
import { NextRequest } from 'next/server';
import { middleware, wantsMarkdown } from '@/middleware';
import { sectionToMarkdown, projectsToMarkdown, stripHtml } from '@/lib/agent-content';
import { serializeJsonLd } from '@/lib/seo/json-ld';
import { buildIndexNowPayload } from '@/lib/seo/indexnow';
import { SecurityHeadersBuilder } from '@/lib/security/headers';
import { SITE_URL } from '@/lib/site';

describe('robots.txt', () => {
  const rules = robots().rules;
  const list = Array.isArray(rules) ? rules : [rules];

  it('never blocks the /_next/ assets crawlers need to render the page', () => {
    for (const rule of list) {
      const disallow = ([] as string[]).concat(rule.disallow ?? []);
      expect(disallow.some((p) => p.startsWith('/_next'))).toBe(false);
    }
  });

  it('keeps private paths private for every agent', () => {
    for (const rule of list) {
      expect(rule.disallow).toEqual(expect.arrayContaining(['/admin/', '/api/', '/handler/']));
    }
  });

  it('names the major search and AI crawlers explicitly', () => {
    const agents = list.flatMap((r) => ([] as string[]).concat(r.userAgent ?? []));
    for (const bot of ['Googlebot', 'Bingbot', 'GPTBot', 'ClaudeBot', 'PerplexityBot']) {
      expect(agents).toContain(bot);
    }
  });

  it('points at the canonical sitemap', () => {
    expect(robots().sitemap).toBe(`${SITE_URL}/sitemap.xml`);
  });
});

describe('markdown content negotiation', () => {
  it('ignores browsers', () => {
    expect(wantsMarkdown('text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8')).toBe(false);
    expect(wantsMarkdown(null)).toBe(false);
    expect(wantsMarkdown('*/*')).toBe(false);
  });

  it('serves agents that prefer markdown', () => {
    expect(wantsMarkdown('text/markdown')).toBe(true);
    expect(wantsMarkdown('text/markdown, text/html;q=0.5')).toBe(true);
    expect(wantsMarkdown('text/html, text/markdown')).toBe(false);
  });

  it('follows quality values before order', () => {
    expect(wantsMarkdown('text/markdown;q=0, text/html')).toBe(false);
    expect(wantsMarkdown('text/html;q=0.2, text/markdown;q=1')).toBe(true);
    expect(wantsMarkdown('text/markdown;q=0.4, text/html;q=0.9')).toBe(false);
  });

  it('tells caches that HTML pages also exist as markdown', () => {
    const page = middleware(new NextRequest('https://site.example/faq', { headers: { accept: 'text/html' } }));
    expect(page.headers.get('Vary')).toContain('Accept');
  });
});

describe('agent markdown rendering', () => {
  it('turns résumé-shaped JSON into readable markdown and drops presentation keys', () => {
    const md = sectionToMarkdown({
      title: 'Experience',
      icon: 'cloud',
      show_typing_effect: true,
      work_experience: [
        {
          role: 'Senior IT Systems & Customer Engineer',
          company: 'Swift',
          period: '2025 – Present',
          color: 'primary',
          highlights: ['Kept the lights on', 'Automated the rest'],
        },
      ],
    });
    expect(md).toContain('**Senior IT Systems & Customer Engineer** — Swift (2025 – Present)');
    expect(md).toContain('### Work experience');
    expect(md).toContain('Kept the lights on');
    expect(md).not.toMatch(/cloud|primary|typing/i);
  });

  it('strips HTML from CMS strings', () => {
    expect(stripHtml('<p>Hello <b>world</b></p>')).toBe('Hello world');
    expect(sectionToMarkdown({ bio: '<p>Hi &amp; welcome</p>' })).toBe('Hi & welcome');
  });

  it('only emits http(s) links', () => {
    const md = sectionToMarkdown({ items: [{ title: 'X', url: 'javascript:alert(1)' }, { title: 'Y', url: 'https://ok.example' }] });
    expect(md).not.toContain('javascript:');
    expect(md).toContain('<https://ok.example>');
  });

  it('renders projects', () => {
    const md = projectsToMarkdown([
      { title: 'Octo', tagline: 'Agents', impact: [{ metric: 'Speed', value: '3×' }], technologies: ['Next.js'], project_url: 'https://octo.example' },
    ]);
    expect(md).toContain('### Octo');
    expect(md).toContain('Impact: Speed 3×');
    expect(md).toContain('<https://octo.example>');
  });
});

describe('JSON-LD serialisation', () => {
  it('cannot be broken out of with a CMS value', () => {
    const out = serializeJsonLd({ image: '</script><script>alert(1)</script>' });
    expect(out).not.toContain('</script>');
    expect(JSON.parse(out).image).toBe('</script><script>alert(1)</script>');
  });
});

describe('IndexNow', () => {
  it('builds a payload for the canonical host with an explicit key location', () => {
    const payload = buildIndexNowPayload('abcdef1234567890');
    expect(payload.host).toBe(new URL(SITE_URL).host);
    expect(payload.keyLocation).toBe(`${SITE_URL}/indexnow.txt`);
    expect(payload.urlList).toEqual([SITE_URL]);
  });
});

describe('CSP allows the analytics that are configured', () => {
  const csp = new SecurityHeadersBuilder().withCSP().build()['Content-Security-Policy'] ?? '';
  it('loads GA4 and Clarity', () => {
    expect(csp).toContain('https://www.googletagmanager.com');
    expect(csp).toContain('https://www.clarity.ms');
    expect(csp).toContain('https://*.google-analytics.com');
  });
});
