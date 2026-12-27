'use client';

import { createContext, useContext, useEffect, useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

type Version = { id: string; label: string };

const RoleContext = createContext<{ role: string; choose: (id: string) => void }>({ role: '', choose: () => {} });

/** The target role chosen on /resume. Empty: the general resume. */
export const useResumeRole = () => useContext(RoleContext);

/**
 * Holds the chosen role for the page, the filter and the PDF dialog.
 *
 * The role is in the address (`/resume?role=technical-trainer`), so the owner
 * can send a recruiter straight to it. Only the browser reads it: a server that
 * reads `searchParams` cannot cache the page.
 */
export function RoleProvider({ versions, children }: { versions: Version[]; children: ReactNode }) {
  const [role, setRole] = useState('');

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('role');
    if (wanted && versions.some((version) => version.id === wanted)) setRole(wanted);
    // Once, on load. After that the list below is the only thing that changes it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choose = (id: string) => {
    setRole(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('role', id);
    else url.searchParams.delete('role');
    window.history.replaceState(window.history.state, '', url);
  };

  return <RoleContext.Provider value={{ role, choose }}>{children}</RoleContext.Provider>;
}

/** `hiddenCount`: how many items each role leaves out, so the page says that it does not show everything. */
export function RoleSelect({ versions, hiddenCount }: { versions: Version[]; hiddenCount: Record<string, number> }) {
  const { role, choose } = useResumeRole();
  const id = useId();
  const count = hiddenCount[role] ?? 0;

  return (
    <div className="mt-8 flex flex-col gap-x-4 gap-y-2 sm:flex-row sm:flex-wrap sm:items-center">
      <label htmlFor={id} className="text-sm font-semibold text-slate-900">
        Show the resume for
      </label>
      <div className="relative w-full sm:w-auto">
        <select
          id={id}
          value={role}
          onChange={(event) => choose(event.target.value)}
          className="min-h-11 w-full cursor-pointer appearance-none truncate rounded-lg border border-slate-500 bg-white pl-3 pr-10 text-base text-slate-900 transition-colors hover:border-slate-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 sm:w-auto sm:max-w-[24rem]"
        >
          <option value="">Any role</option>
          {versions.map((version) => (
            <option key={version.id} value={version.id}>
              {version.label}
            </option>
          ))}
        </select>
        <ChevronDown size={16} aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-600" />
      </div>
      <p role="status" className="min-h-[1.5em] text-sm leading-normal text-slate-600">
        {role && count > 0 && `${count} other ${count === 1 ? 'item is' : 'items are'} hidden.`}
      </p>
    </div>
  );
}

/**
 * One item of the page. With a role chosen, it shows if the item is for that
 * role. It stays in the HTML when it does not show, so a crawler reads it.
 */
export function RoleItem({
  as: Tag = 'li',
  roles,
  general = true,
  className = '',
  children,
}: {
  as?: 'li' | 'div';
  roles: string[];
  /** False: only a role shows it. */
  general?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { role } = useResumeRole();
  return (
    // A display class such as `grid` is stronger than the `hidden` attribute alone.
    <Tag hidden={role ? !roles.includes(role) : !general} className={`[&[hidden]]:hidden ${className}`}>
      {children}
    </Tag>
  );
}

/** A list in one sentence, for example the skills. */
export function RoleWords({ items, roles }: { items: string[]; roles: string[][] }) {
  const { role } = useResumeRole();
  return <>{items.filter((_, index) => !role || roles[index].includes(role)).join(', ')}</>;
}
