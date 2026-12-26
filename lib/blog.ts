export const BLOG_URL = 'https://blog.suzarilshah.uk';

export interface BlogPost {
  title: string;
  link: string;
  pubDate: string;
  description: string;
  categories: string[];
  thumbnail?: string;
  readTime?: number;
}

interface ApiBlogPost {
  title: string;
  url: string;
  summary?: string;
  ogImage?: string;
  featuredImage?: string;
  publishedAt: string;
  readTime?: number;
  tags?: { name: string }[];
}

/**
 * The latest blog posts, newest first. Shared by /api/blog and /feed.xml.
 * Next caches the upstream response for five minutes. An unreachable blog
 * gives an empty list: it is a separate site and must not break this one.
 */
export async function getBlogPosts(): Promise<BlogPost[]> {
  try {
    const response = await fetch(`${BLOG_URL}/api/public/blog?limit=20`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Blog API returned ${response.status}`);

    const body: { success?: boolean; data?: ApiBlogPost[] } = await response.json();
    if (!body.success || !Array.isArray(body.data)) throw new Error('Unexpected blog API response');

    return body.data
      .map((post) => ({
        title: post.title,
        link: post.url,
        pubDate: post.publishedAt,
        description: post.summary || '',
        categories: post.tags?.map((tag) => tag.name) ?? [],
        thumbnail: post.featuredImage || post.ogImage,
        readTime: post.readTime,
      }))
      .sort((a, b) => (Date.parse(b.pubDate) || 0) - (Date.parse(a.pubDate) || 0));
  } catch (error) {
    console.error('Could not read the blog:', error);
    return [];
  }
}
