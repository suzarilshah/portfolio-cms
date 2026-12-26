import { buildIndexDocument, markdownResponse } from '@/lib/agent-document';

// llms.txt (https://llmstxt.org): the entry point AI agents look for first.
export const revalidate = 300;

export async function GET() {
  return markdownResponse(await buildIndexDocument());
}
