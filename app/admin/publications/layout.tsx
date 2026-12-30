import { SECTION_EDITORS, adminTitle } from '../sections';

// This page is a client component, so the tab title is set here.
export const metadata = adminTitle(SECTION_EDITORS.publications.label);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
