import { copyrightYear } from '@/lib/dates';
import { getSpeakerSessions } from '@/lib/sessionize';
import { getBadges, getSections, getSettings } from '@/lib/site-data';
import Navigation from './components/Navigation';
import PageSections from './components/PageSections';
import ProjectsShowcase from '@/components/ProjectsShowcaseWrapper';
import Footer from './components/Footer';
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
    has_resume_file: false,
    background_svg_color: 'blue',
    background_overlay_opacity: 30,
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
  // The resume versions are for the PDF, which needs an email address.
  if (sectionData.about) {
    const { resume_targets, ...about } = sectionData.about;
    sectionData.about = about;
  }
  // A database with no rows yet shows every section with its defaults.
  const renderOrder = visible.length > 0 ? visible.map((row) => row.section_key) : defaultOrder;

  const settings = {
    logo_text: s.logo_text || defaultSettings.logo_text,
    logo_highlight: s.logo_highlight || defaultSettings.logo_highlight,
    logo_url: s.logo_url || defaultSettings.logo_url,
    profile_photo_url: s.profile_photo_url || defaultSettings.profile_photo_url,
    favicon_url: s.favicon_url || defaultSettings.favicon_url,
    accent_color: s.accent_color || defaultSettings.accent_color,
    has_resume_file: s.has_resume_file ?? defaultSettings.has_resume_file,
    background_svg_color: s.background_svg_color || defaultSettings.background_svg_color,
    background_overlay_opacity: s.background_overlay_opacity ?? defaultSettings.background_overlay_opacity,
    background_grid_intensity:
      s.background_grid_intensity ?? defaultSettings.background_grid_intensity,
    nav_items: s.nav_items ?? defaultSettings.nav_items,
    footer: s.footer ?? defaultSettings.footer,
    identity: s.identity ?? defaultSettings.identity,
  };

  // Another site. It gives an empty list when it does not answer, and is left
  // alone when its section is hidden.
  const sessions = renderOrder.includes('community') ? await getSpeakerSessions() : [];

  return { sectionData, renderOrder, badges, settings, sessions };
}

export default async function Home() {
  const { sectionData, renderOrder, badges, settings, sessions } = await getData();

  return (
    // `overflow-x-clip` rather than `overflow-hidden`. Both stop the credential
    // belt causing a horizontal scrollbar, but `hidden` on one axis forces the
    // other to `auto`, which makes this element a scroll container, and a
    // scroll container ancestor silently disables `position: sticky` in
    // everything inside it. The sticky column in Awards depends on that.
    <main className="relative min-h-screen overflow-x-clip selection:bg-primary-100 selection:text-primary-900">
      {/* The logo and the Home link point here when the hero is hidden. */}
      {!renderOrder.includes('hero') && <span id="home" className="absolute top-0" />}

      {/* Global Grid Background with Parallax. Its controls stay
          database-driven, so they are still set from Design & SEO in the CMS. */}
      <GridBackground
        svgColor={settings.background_svg_color}
        overlayOpacity={settings.background_overlay_opacity}
        gridIntensity={settings.background_grid_intensity}
      />

      {/* Navigation */}
      <Navigation settings={settings} />

      {/* Main content. The key → component map lives in PageSections so the
          CMS can swap content in without a round trip; see lib/preview. */}
      <PageSections
        sectionData={sectionData}
        renderOrder={renderOrder}
        badges={badges}
        settings={settings}
        sessions={sessions}
        projectsSlot={
          <ProjectsShowcase
            content={sectionData.projects}
            index={renderOrder.filter((key) => key !== 'hero').indexOf('projects') + 1}
          />
        }
      />

      {/* Footer */}
      <Footer content={settings.footer} settings={settings} year={copyrightYear()} />
    </main>
  );
}
