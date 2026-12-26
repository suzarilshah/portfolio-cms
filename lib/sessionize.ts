export interface SpeakerSession {
  title: string;
  link: string;
}

export const SESSIONIZE_PROFILE = 'https://sessionize.com/suzarilshah';
const EMBED_URL = 'https://sessionize.com/api/speaker/sessions/qe8n7ez6dg/1x1x3fb393x';

/**
 * The talks on offer, from the Sessionize embed. The answer is a script that
 * writes HTML, so the links are read out of the text. No answer gives an empty
 * list: it is a separate site and must not break this one.
 */
export async function getSpeakerSessions(): Promise<SpeakerSession[]> {
  try {
    const response = await fetch(EMBED_URL, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`Sessionize returned ${response.status}`);
    const links = (await response.text()).matchAll(/<a href="([^"]+)"[^>]*class="sz-item__title"[^>]*>([^<]+)<\/a>/g);
    return [...links]
      .map(([, link, title]) => ({ link, title: title.replace(/&amp;/g, '&').trim() }))
      .filter(({ link, title }) => title && /^https:\/\//.test(link));
  } catch (error) {
    console.error('Could not read Sessionize:', error);
    return [];
  }
}
