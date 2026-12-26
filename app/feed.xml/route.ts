import { getBlogPosts } from '@/lib/blog';
import { buildFeed } from '@/lib/feed';
import { PERSON, SITE_URL } from '@/lib/site';

// The blog has no feed of its own, so the portfolio publishes one for it.
export const revalidate = 300;

export async function GET() {
  const xml = buildFeed(await getBlogPosts(), {
    url: SITE_URL,
    title: `${PERSON.name}: writing`,
    description: 'Articles on cloud architecture, containers, DevOps and AI.',
  });
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
