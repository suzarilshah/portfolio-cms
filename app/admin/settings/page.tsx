import SettingsForm from './SettingsForm';
import { CONFIG_PAGES, adminTitle } from '../sections';

export const metadata = adminTitle(CONFIG_PAGES.settings.label);

export default function SettingsPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-[var(--text)] mb-6">{CONFIG_PAGES.settings.label}</h1>
      <SettingsForm />
    </div>
  );
}
