import type { TailoredResume } from '@/lib/resume-tailor';

/** Said beside each field that asks for the address. Keep it true. */
export const RESUME_EMAIL_NOTICE =
  'Required. I save your address to see who downloads my resume, and I may write to you about it. I do not share it.';

/**
 * The name that the browser offers for the PDF file. Letters, digits and
 * hyphens only: some application forms refuse or rename a file that has a
 * space, an accent or a symbol in its name.
 */
export function pdfFileName(name: string, label?: string): string {
  return [name, 'Resume', label]
    .map((part) =>
      (part ?? '')
        .normalize('NFKD')
        // The accent that NFKD splits from its letter: "ü" becomes "u", not "u-".
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^A-Za-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
    )
    .filter(Boolean)
    .join('-');
}

/** What the server gives for an address: the text of one PDF, or the uploaded file. */
export type ResumePdf = TailoredResume;
export type ResumeFile = { url: string };

/** Trades an email address for the resume. Throws an Error whose message can be shown. */
export async function requestResume(request: { email: string; version: string }): Promise<ResumePdf>;
export async function requestResume(request: { email: string; file: true }): Promise<ResumeFile>;
export async function requestResume(request: object): Promise<ResumePdf | ResumeFile> {
  let response: Response;
  try {
    response = await fetch('/api/resume/download', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
  } catch {
    throw new Error('The site did not answer. Check your connection and try again.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    throw new Error(body?.error || 'The resume could not be prepared. Try again in a minute.');
  }
  return body;
}
