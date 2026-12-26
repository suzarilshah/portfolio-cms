'use client';

import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

interface TypingEffectProps {
  phrases: string[];
  typingSpeed?: number;
  deletingSpeed?: number;
  pauseDuration?: number;
  className?: string;
}

/**
 * Types each phrase, pauses, deletes it, and moves to the next.
 *
 * It starts with the first phrase complete, so the server-rendered page is not
 * blank here. Assistive technology and crawlers get the full list once, not a
 * live region that changes many times a second.
 */
export default function TypingEffect({
  phrases,
  typingSpeed = 100,
  deletingSpeed = 50,
  pauseDuration = 2000,
  className = '',
}: TypingEffectProps) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [length, setLength] = useState(phrases[0]?.length ?? 0);
  const [deleting, setDeleting] = useState(false);

  const phrase = phrases[index % Math.max(phrases.length, 1)] ?? '';

  useEffect(() => {
    if (reduce || phrases.length === 0) return;

    const complete = !deleting && length >= phrase.length;
    const timer = setTimeout(
      () => {
        if (complete) {
          setDeleting(true);
        } else if (!deleting) {
          setLength((current) => current + 1);
        } else if (length > 0) {
          setLength((current) => current - 1);
        } else {
          setDeleting(false);
          setIndex((current) => (current + 1) % phrases.length);
        }
      },
      complete ? pauseDuration : deleting ? deletingSpeed : typingSpeed
    );
    return () => clearTimeout(timer);
  }, [reduce, phrases.length, phrase, length, deleting, typingSpeed, deletingSpeed, pauseDuration]);

  return (
    <>
      <span className="sr-only">{phrases.join(', ')}</span>
      <span aria-hidden className={`typing-cursor ${className}`}>
        {reduce ? phrases[0] : phrase.slice(0, length)}
      </span>
    </>
  );
}
