import { CONFIG_PAGES, adminTitle } from '../sections';

// This page is a client component, so the tab title is set here.
export const metadata = adminTitle(CONFIG_PAGES.resume.label);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
