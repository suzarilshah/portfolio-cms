import type { BlogPost } from '@/lib/blog';

const escapeXml = (value: string) =>
  value
    // Control characters are not legal in XML 1.0, escaped or not.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function buildFeed(posts: BlogPost[], site: { url: string; title: string; description: string }): string {
  const items = posts.map((post) => {
    const date = new Date(post.pubDate);
    return [
      '<item>',
      `<title>${escapeXml(post.title)}</title>`,
      `<link>${escapeXml(post.link)}</link>`,
      `<guid isPermaLink="true">${escapeXml(post.link)}</guid>`,
      Number.isNaN(date.getTime()) ? '' : `<pubDate>${date.toUTCString()}</pubDate>`,
      `<description>${escapeXml(post.description)}</description>`,
      ...post.categories.map((category) => `<category>${escapeXml(category)}</category>`),
      '</item>',
    ].join('');
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>',
    `<title>${escapeXml(site.title)}</title>`,
    `<link>${escapeXml(site.url)}</link>`,
    `<description>${escapeXml(site.description)}</description>`,
    '<language>en</language>',
    `<atom:link href="${escapeXml(site.url)}/feed.xml" rel="self" type="application/rss+xml"/>`,
    ...items,
    '</channel></rss>',
  ].join('\n');
}
