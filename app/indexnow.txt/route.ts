import { indexNowKey } from '@/lib/seo/indexnow';

// Proves to IndexNow engines that pings for this host come from its owner.
export const dynamic = 'force-dynamic';

export async function GET() {
  const key = await indexNowKey();
  if (!key) return new Response('Not found', { status: 404 });
  return new Response(key, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
