import BadgeManager from './BadgeManager';
import { CONFIG_PAGES, adminTitle } from '../sections';

export const metadata = adminTitle(CONFIG_PAGES.badges.label);

export default function BadgesPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-[var(--text)] mb-6">{CONFIG_PAGES.badges.label}</h1>
      <BadgeManager />
    </div>
  );
}
