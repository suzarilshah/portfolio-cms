/**
 * The heading of a section. Every section of the public page uses it, so there
 * is one size, one position and one distance to the content below.
 */
export function SectionHeading({
  title,
  eyebrow,
  standfirst,
  className = 'mb-10 sm:mb-12',
}: {
  title: string;
  /** The small line above the title, for a section that has one in the CMS. */
  eyebrow?: string;
  standfirst?: string;
  className?: string;
}) {
  return (
    <header className={className}>
      {eyebrow && <p className="mb-2 font-semibold text-accent">{eyebrow}</p>}
      <h2 className="max-w-[22ch] text-balance text-title font-bold text-ink [overflow-wrap:anywhere]">{title}</h2>
      {standfirst && <p className="mt-3 max-w-[60ch] text-pretty text-lead">{standfirst}</p>}
    </header>
  );
}

/** The heading of a list inside a section. */
export function ListHeading({ children }: { children: string }) {
  return <h3 className="mb-4 text-heading font-bold text-ink">{children}</h3>;
}
