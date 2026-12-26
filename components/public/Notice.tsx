import type { ReactNode } from 'react';

/** A whole page with one message: not found, or an error. */
export default function Notice({
  title,
  message,
  children,
}: {
  title: string;
  message: string;
  children: ReactNode;
}) {
  return (
    <main className="river flex min-h-screen flex-col justify-center py-24">
      <h1 className="max-w-[17ch] text-balance text-display font-bold text-ink">{title}</h1>
      <p className="mt-5 max-w-[52ch] text-pretty text-lead">{message}</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">{children}</div>
    </main>
  );
}
