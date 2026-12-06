import { buildIndexDocument, markdownResponse } from '@/lib/agent-document';

// llms.txt (https://llmstxt.org): the entry point AI agents look for first.
export const dynamic = 'force-dynamic';

export async function GET() {
  return markdownResponse(await buildIndexDocument());
}
