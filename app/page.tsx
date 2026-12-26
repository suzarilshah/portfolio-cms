import { isActiveBadge } from '@/lib/badges';
import { getBlogPosts } from '@/lib/blog';
import { getSpeakerSessions } from '@/lib/sessionize';
import { getBadges, getSections, getSettings } from '@/lib/site-data';
import Navigation from './components/Navigation';
import PageSections from './components/PageSections';
import ProjectsShowcase from '@/components/ProjectsShowcaseWrapper';
import Footer from './components/Footer';
import type { Badge } from './components/AwardsSection';
import GridBackground from '@/components/GridBackground';

// Cached at the edge; see the note in app/layout.tsx. The CMS preview still sees
// drafts at once because it sends them to the page with postMessage.
export const revalidate = 300;

async function getData() {
  // Used for any value the settings row leaves empty.
  const defaultSettings = {
    logo_text: 'SUZARIL',
    logo_highlight: 'SHAH',
    logo_url: null,
    profile_photo_url: null,
    favicon_url: null,
    accent_color: 'primary',
    resume_url: null,
    background_svg_color: 'blue',
    background_pattern: 'none',
    // Chrome that used to be hardcoded in components. Null means "the
    // component decides", which keeps the page rendering if the migration
    // has not run against this database yet.
    background_grid_intensity: 55,
    nav_items: null,
    footer: null,
    identity: null,
  };

  const defaultOrder = ['hero', 'about', 'skills', 'projects', 'experience', 'education', 'awards', 'publications', 'community', 'contact'];
  
  const [sections, badges, s] = await Promise.all([getSections(), getBadges(), getSettings()]);

  // Hidden sections stop here: anything passed to PageSections is serialised
  // into the page source, where a visitor could read it.
  const visible = sections.filter((row) => row.is_visible !== false);
  const sectionData: Record<string, any> = Object.fromEntries(
    visible.map((row) => [row.section_key, row.content])
  );
  // A database with no rows yet shows every section with its defaults.
  const renderOrder = visible.length > 0 ? visible.map((row) => row.section_key) : defaultOrder;

  const settings = {
    logo_text: s.logo_text || defaultSettings.logo_text,
    logo_highlight: s.logo_highlight || defaultSettings.logo_highlight,
    logo_url: s.logo_url || defaultSettings.logo_url,
    profile_photo_url: s.profile_photo_url || defaultSettings.profile_photo_url,
    favicon_url: s.favicon_url || defaultSettings.favicon_url,
    accent_color: s.accent_color || defaultSettings.accent_color,
    resume_url: s.resume_url || defaultSettings.resume_url,
    background_svg_color: s.background_svg_color || defaultSettings.background_svg_color,
    background_pattern: s.background_pattern || defaultSettings.background_pattern,
    background_grid_intensity:
      s.background_grid_intensity ?? defaultSettings.background_grid_intensity,
    nav_items: s.nav_items ?? defaultSettings.nav_items,
    footer: s.footer ?? defaultSettings.footer,
    identity: s.identity ?? defaultSettings.identity,
  };

  // Two other sites. Each gives an empty list when it does not answer, and is
  // left alone when its section is hidden.
  const [posts, sessions] = await Promise.all([
    renderOrder.includes('publications') ? getBlogPosts() : [],
    renderOrder.includes('community') ? getSpeakerSessions() : [],
  ]);

  return { sectionData, renderOrder, badges: badges.filter((badge) => isActiveBadge(badge)) as Badge[], settings, posts, sessions };
}

export default async function Home() {
  const { sectionData, renderOrder, badges, settings, posts, sessions } = await getData();

  return (
    <div className="relative min-h-screen overflow-x-clip selection:bg-primary-100 selection:text-primary-900">
      {/* The logo and the Home link point here when the hero is hidden. */}
      {!renderOrder.includes('hero') && <span id="home" className="absolute top-0" />}

      <GridBackground
        pattern={settings.background_pattern}
        color={settings.background_svg_color}
        intensity={settings.background_grid_intensity}
      />
      <Navigation settings={settings} />

      {/* The key → component map lives in PageSections, so the CMS can swap
          content in without a round trip; see lib/preview. */}
      <main id="content">
        <PageSections
          sectionData={sectionData}
          renderOrder={renderOrder}
          badges={badges}
          settings={settings}
          projectsSlot={<ProjectsShowcase content={sectionData.projects} />}
          posts={posts}
          sessions={sessions}
          today={new Date().toISOString()}
        />
      </main>

      <Footer content={settings.footer} settings={settings} />
    </div>
  );
}
