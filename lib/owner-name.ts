import { PERSON } from '@/lib/site';

/**
 * True when a text holds the owner's name in one of its spellings. The hero
 * adds the name for a screen reader only when the headline does not show it.
 */
export function namesOwner(text: string): boolean {
  const lower = text.toLowerCase();
  return [PERSON.name, ...PERSON.alternateNames].some((name) => lower.includes(name.toLowerCase()));
}
