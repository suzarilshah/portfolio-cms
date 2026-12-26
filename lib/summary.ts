import { stripHtml } from '@/lib/agent-content';
import { ownerName } from '@/lib/faq';

/**
 * One or two sentences that say who the owner is, for search results, shared
 * links and AI files. The text saved in the CMS wins. Without it, the summary
 * comes from the saved job, credentials and skills, so it changes with them.
 */
export function siteSummary(settings: Record<string, any>, content: Record<string, any>): string {
  const saved = stripHtml(String(settings.seo_description ?? '')).trim();
  if (saved) return saved;

  const words = (value: unknown, pick: (item: any) => unknown = (item) => item) =>
    (Array.isArray(value) ? value : []).map((item) => stripHtml(String(pick(item) ?? '')).trim()).filter(Boolean);

  const identity = settings.identity ?? {};
  const job = [identity.job_title, identity.employer].filter(Boolean).join(' at ');
  const sentences = [
    [ownerName(settings), job, identity.locality].filter(Boolean).join(', '),
    words(content.hero?.credentials, (credential) => credential?.label).slice(0, 4).join(', '),
    words(content.about?.skills).slice(0, 4).join(', '),
  ].filter(Boolean);
  // Search results cut a longer text, so the last sentence goes first.
  while (sentences.length > 1 && sentences.join('. ').length > 200) sentences.pop();
  return `${sentences.join('. ')}.`;
}
