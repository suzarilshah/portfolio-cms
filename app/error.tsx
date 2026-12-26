'use client';

import { useEffect } from 'react';
import Action from '@/components/public/Action';
import Notice from '@/components/public/Notice';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('Application error:', error.message, error.digest);
  }, [error]);

  return (
    <Notice
      title="This page did not load"
      message={`The fault is on this site and not on your side. Try it again.${
        error.digest ? ` If it stays, send this number with your message: ${error.digest}.` : ''
      }`}
    >
      <button
        type="button"
        onClick={reset}
        className="inline-flex min-h-12 items-center justify-center whitespace-nowrap rounded-full bg-ink px-6 font-semibold text-paper transition-[background-color,transform] duration-150 hover:bg-accent active:scale-[0.98]"
      >
        Try again
      </button>
      <Action href="/">Go to the home page</Action>
    </Notice>
  );
}
