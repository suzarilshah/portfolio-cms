'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

type State = 'idle' | 'copied' | 'failed';
const WORD: Record<State, string> = { idle: 'Copy', copied: 'Copied', failed: 'Select the text' };

/** Copies one value. The behaviour follows the Arc copy button, without its animation library. */
export default function CopyButton({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<State>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(value);
      setState('copied');
    } catch {
      setState('failed');
    }
    timer.current = setTimeout(() => setState('idle'), 2000);
  };

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-rule-strong bg-paper px-4 text-note font-semibold text-ink transition-[border-color,transform] duration-150 hover:border-ink active:scale-[0.98]"
    >
      {state === 'copied' ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      <span aria-live="polite">{WORD[state]}</span>
      <span className="sr-only">{label}</span>
    </button>
  );
}
