import { NextResponse } from 'next/server';
import { secureDb } from '@/lib/security/database';
import { SecurityValidator } from '@/lib/security/validation';
import { createSecureAPIHandler } from '@/lib/security/middleware';
import { publicContentChanged } from '@/lib/publish';
import { CONFLICT, isRevision } from '@/lib/revision';

/**
 * One statement writes the content and its history record, so the two are
 * saved or none of them is. The history record was a second query once: when
 * it failed, the content was live but the answer was an error with no new
 * mark, and the next try of the owner was refused as the save of another tab.
 *
 * The mark is of the content alone. A change of order or visibility is not a
 * newer version of the text, and must not stop a save.
 */
const withHistory = (write: string) =>
  `WITH saved AS (
     ${write}
     RETURNING *, md5(content::text) AS revision
   ), history AS (
     INSERT INTO content_history (section_key, content) SELECT section_key, content FROM saved
   )
   SELECT * FROM saved`;

type Row = Record<string, unknown>;
// A conflict holds the mark of the content that is saved now.
type Outcome = { saved: Row } | { conflict: string | undefined };

/**
 * Writes the content when the saved content is still the one that the editor
 * opened (`base`, or null for "no row"). Gives a conflict when another save
 * came first. Each statement tests and writes in one step, so no save can come
 * between the test and the write.
 */
async function saveOver(base: string | null, key: string, content: string): Promise<Outcome> {
  if (base !== null) {
    const updated = await secureDb.query(
      withHistory(
        `UPDATE content_sections SET content = $2, updated_at = NOW()
         WHERE section_key = $1 AND md5(content::text) = $3`
      ),
      [key, content, base]
    );
    if (updated.length > 0) return { saved: updated[0] };
    // No row changed. A row with other content is a conflict. No row at all
    // means that the section is gone, so the save makes it again.
    const current = await currentRevision(key);
    if (current !== undefined) return { conflict: current };
  }
  const inserted = await secureDb.query(
    withHistory(
      `INSERT INTO content_sections (section_key, content)
       VALUES ($1, $2)
       ON CONFLICT (section_key) DO NOTHING`
    ),
    [key, content]
  );
  if (inserted.length > 0) return { saved: inserted[0] };
  // Another tab made the row first.
  return { conflict: await currentRevision(key) };
}

async function currentRevision(key: string): Promise<string | undefined> {
  const rows = await secureDb.query(
    'SELECT md5(content::text) AS revision FROM content_sections WHERE section_key = $1',
    [key]
  );
  return rows[0]?.revision;
}

export const GET = createSecureAPIHandler(async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const key = searchParams.get('key');

  // Validate section key parameter
  if (key && !/^[a-zA-Z0-9_-]+$/.test(key)) {
    return NextResponse.json({ error: 'Invalid section key' }, { status: 400 });
  }

  try {
    if (key) {
        const result = await secureDb.query(
          'SELECT *, md5(content::text) AS revision FROM content_sections WHERE section_key = $1',
          [key]
        );
        return NextResponse.json(result[0] || {});
    } else {
        const result = await secureDb.query('SELECT * FROM content_sections');
        return NextResponse.json(result);
    }
  } catch (error) {
    console.error('Database error:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}, { requireAdmin: true });

export const POST = createSecureAPIHandler(async (request: Request) => {
  try {
    const body = await request.json();
    const { section_key, content, base_revision: base } = body;

    // The mark of the content that the editor opened: a string, or null for a
    // section with no row. A tab from before this rule sends none, and saves
    // as it did before.
    if (base !== undefined && base !== null && !isRevision(base)) {
      return NextResponse.json(
        { error: 'The version mark of this editor is not correct. Load the page again.' },
        { status: 400 }
      );
    }

    // Validate and sanitize input
    const validation = SecurityValidator.validateSectionContent(section_key, content);
    if (!validation.isValid) {
      return NextResponse.json({ error: 'Validation failed', details: validation.errors }, { status: 400 });
    }
    
    const sanitized = validation.sanitized!;

    const stored = JSON.stringify(sanitized.content);
    let saved: Row | undefined;
    if (base === undefined) {
      const result = await secureDb.query(
        withHistory(
          `INSERT INTO content_sections (section_key, content)
           VALUES ($1, $2)
           ON CONFLICT (section_key)
           DO UPDATE SET content = $2, updated_at = NOW()`
        ),
        [sanitized.sectionKey, stored]
      );
      saved = result[0];
    } else {
      const outcome = await saveOver(base, sanitized.sectionKey, stored);
      if ('conflict' in outcome) {
        return NextResponse.json({ ...CONFLICT, revision: outcome.conflict }, { status: 409 });
      }
      saved = outcome.saved;
    }

    // The content and its history record are saved. No query comes after this,
    // so the answer cannot be an error for content that is live.
    publicContentChanged();

    return NextResponse.json(saved);
  } catch (error) {
    console.error('Database error:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}, { requireAdmin: true, requireCSRF: true });
