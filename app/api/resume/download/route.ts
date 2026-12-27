import { NextResponse } from 'next/server';
import { domainTakesMail, normalizeEmail } from '@/lib/email';
import type { ResumePdf } from '@/lib/resume-request';
import { tailorResume } from '@/lib/resume-tailor';
import { buildResumeView } from '@/lib/resume-view';
import { secureDb } from '@/lib/security/database';
import { createSecureAPIHandler } from '@/lib/security/middleware';
import { getBadges, getProjects, getResumeFileUrl, getSettings, getVisibleContent } from '@/lib/site-data';

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The text of one PDF. An empty version is the general resume. Null: no such version. */
async function resumePdf(version: string): Promise<ResumePdf | null> {
  const [settings, content, projects, badges] = await Promise.all([
    getSettings(),
    getVisibleContent(),
    getProjects(),
    getBadges(),
  ]);
  const resume = buildResumeView({ settings, content, projects, badges });
  const target = resume.targets.find((item) => item.id === version) ?? null;
  if (version && !target) return null;
  // The other versions stay here: one request gives one finished PDF.
  return tailorResume(resume, target);
}

/**
 * The only way to the resume as a file. The address is saved first and the
 * resume is in the answer, so a page script that skips the form gets nothing.
 */
export const POST = createSecureAPIHandler(
  async (request) => {
    const body = await request.json().catch(() => null);

    const email = normalizeEmail(body?.email);
    if (!email) return refuse('Enter a full email address, for example name@company.com.', 400);
    if (!(await domainTakesMail(email.split('@')[1]))) {
      return refuse('This address cannot receive mail. Check the part after the @.', 400);
    }

    try {
      const url = body.file === true ? await getResumeFileUrl() : '';
      const answer =
        body.file === true ? url && { url } : await resumePdf(typeof body.version === 'string' ? body.version : '');
      if (!answer) return refuse('This resume is not available now. Reload the page and try again.', 404);

      await secureDb.query(
        `INSERT INTO resume_downloads (email, downloaded_at)
         VALUES ($1, NOW())
         ON CONFLICT (email) DO UPDATE SET downloaded_at = NOW()`,
        [email]
      );
      return NextResponse.json(answer, { headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
      console.error('Resume download error:', error);
      return refuse('The resume could not be prepared. Try again in a minute.', 500);
    }
  },
  { requireAuth: false, requireCSRF: true, rateLimit: { windowMs: 10 * 60 * 1000, maxRequests: 20 } }
);
