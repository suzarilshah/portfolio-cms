import { buildFullDocument, markdownResponse } from '@/lib/agent-document';

// The whole portfolio as markdown, for agents that want the content rather
// than the animated page. Also served for `/` when a client asks for
// `Accept: text/markdown` (see middleware.ts).
export const dynamic = 'force-dynamic';

export async function GET() {
  return markdownResponse(await buildFullDocument());
}
