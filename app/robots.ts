import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

// Paths no crawler needs. `/_next/` is deliberately NOT here: blocking it hides
// the CSS and JS Googlebot and Bingbot need to render the page, which is
// treated as a rendering failure and drags rankings down.
const PRIVATE_PATHS = ['/admin/', '/api/', '/handler/'];

// Search and AI agents named explicitly. `*` already allows them, but naming
// them is the documented opt-in for crawlers that check for their own token
// (and makes the intent obvious to anyone reading robots.txt).
const WELCOMED_AGENTS = [
  'Googlebot',
  'Bingbot',
  'DuckDuckBot',
  'Applebot',
  'Applebot-Extended',
  'Google-Extended',
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-User',
  'Claude-SearchBot',
  'PerplexityBot',
  'Perplexity-User',
  'Meta-ExternalAgent',
  'CCBot',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: PRIVATE_PATHS },
      { userAgent: WELCOMED_AGENTS, allow: '/', disallow: PRIVATE_PATHS },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
