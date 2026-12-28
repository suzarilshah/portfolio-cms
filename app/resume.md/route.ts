import { buildResumeDocument, markdownResponse } from '@/lib/agent-document';

export const revalidate = 300;

export async function GET() {
  return markdownResponse(await buildResumeDocument());
}
