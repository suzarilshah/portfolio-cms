import type { ReactNode } from 'react';

const LOOK = {
  primary: 'bg-ink text-paper hover:bg-accent',
  secondary: 'border border-rule-strong bg-paper text-ink hover:border-ink',
};

/** The one button shape of the public page. It is a link, because each one goes somewhere. */
export default function Action({
  href,
  look = 'secondary',
  icon,
  children,
}: {
  href: string;
  look?: keyof typeof LOOK;
  icon?: ReactNode;
  children: ReactNode;
}) {
  const external = !/^[#/]|^mailto:/.test(href);
  return (
    <a
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={`inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 font-semibold transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] ${LOOK[look]}`}
    >
      <span>{children}</span>
      {icon}
    </a>
  );
}
