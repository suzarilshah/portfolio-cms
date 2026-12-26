import { NextResponse } from 'next/server';
import { buildResume } from '@/lib/resume';
import { mergeProfiles } from '@/lib/site';
import { getBadges, getLastModified, getProjects, getSettings, getVisibleContent } from '@/lib/site-data';

export const revalidate = 300;

export async function GET() {
  const [settings, content, projects, badges, lastModified] = await Promise.all([
    getSettings(),
    getVisibleContent(),
    getProjects(),
    getBadges(),
    getLastModified(),
  ]);
  return NextResponse.json(
    buildResume({
      settings,
      content,
      projects,
      badges,
      lastModified,
      profiles: mergeProfiles(settings.identity?.same_as),
    }),
    // Public, read-only and without credentials, so any origin may read it.
    { headers: { 'X-Robots-Tag': 'noindex', 'Access-Control-Allow-Origin': '*' } }
  );
}
