import type { ReactNode } from 'react';

/** A link inside a list or a sentence. A link to another site opens beside this one. */
export default function TextLink({
  href,
  className = '',
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const external = /^https?:/.test(href);
  return (
    <a
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={`underline decoration-rule-strong decoration-1 underline-offset-4 transition-colors duration-150 hover:text-accent hover:decoration-accent ${className}`}
    >
      {children}
    </a>
  );
}
