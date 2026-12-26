const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const decode = (text: string) =>
  text.replace(/&(?:#(\d{1,6})|#x([\da-f]{1,5})|(\w{1,8}));/gi, (match, decimal, hex, name) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? match;
    const code = decimal ? Number(decimal) : parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });

/** The `content` of `<meta property="…">`. Two tags do not need a whole HTML parser. */
export function readMeta(html: string, property: string): string {
  for (const [tag] of html.slice(0, 500_000).matchAll(/<meta\b[^>]{0,2000}>/gi)) {
    const attribute = (name: string) => {
      const found = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
      return found ? decode(found[1] ?? found[2]).trim() : '';
    };
    if (attribute('property').toLowerCase() === property) return attribute('content');
  }
  return '';
}

/**
 * The name and picture of a badge, from its public Credly page. Null when
 * Credly does not answer, so a caller can keep what it already has.
 *
 * Check the id first: it becomes part of the address.
 */
export async function fetchCredlyBadge(badgeId: string): Promise<{ title: string; image_url: string } | null> {
  try {
    const response = await fetch(`https://www.credly.com/badges/${badgeId}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PortfolioBot/1.0)' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;
    const html = await response.text();
    // Usually "Badge name was issued to Person".
    const title = readMeta(html, 'og:title').split(' was issued to')[0];
    const image = readMeta(html, 'og:image');
    return { title, image_url: /^https:\/\//.test(image) ? image : '' };
  } catch (error) {
    console.error('Could not read the Credly page:', error);
    return null;
  }
}
