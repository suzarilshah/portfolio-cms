import { NextResponse } from 'next/server';
import { createSecureAPIHandler } from '@/lib/security/middleware';
import { BLOG_URL, getBlogPosts } from '@/lib/blog';

export const GET = createSecureAPIHandler(async () => {
  return NextResponse.json({ posts: await getBlogPosts(), blogUrl: BLOG_URL });
});
