import { NextResponse } from 'next/server';
import { secureDb } from '@/lib/security/database';
import { publicContentChanged } from '@/lib/publish';
import { createSecureAPIHandler } from '@/lib/security/middleware';

// Prototype Pollution Protection: Validate projectId is a number
function validateProjectId(projectId: string): boolean {
  const num = parseInt(projectId);
  return !isNaN(num) && num > 0;
}

export const GET = createSecureAPIHandler(async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const projectId = searchParams.get('projectId');

  if (!projectId) {
    return NextResponse.json({ error: 'Project ID required' }, { status: 400 });
  }

  // Validate projectId is a positive integer
  if (!validateProjectId(projectId)) {
    return NextResponse.json({ error: 'Invalid project ID' }, { status: 400 });
  }

  try {
    const result = await secureDb.query(
      'SELECT * FROM project_history WHERE project_id = $1 ORDER BY created_at DESC',
      [parseInt(projectId)]
    );
    return NextResponse.json(result);
  } catch (error) {
    console.error('Database error:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}, { requireAdmin: true });

export const POST = createSecureAPIHandler(async (request: Request) => {
  try {
    const body = await request.json();
    const { history_id } = body;

    // Validate history_id
    if (!history_id) {
      return NextResponse.json({ error: 'History ID required' }, { status: 400 });
    }

    const historyIdNum = parseInt(String(history_id));
    if (isNaN(historyIdNum) || historyIdNum <= 0) {
      return NextResponse.json({ error: 'Invalid history ID' }, { status: 400 });
    }

    // Fetch the snapshot from history
    const historyRes = await secureDb.query('SELECT * FROM project_history WHERE id = $1', [historyIdNum]);
    if (historyRes.length === 0) {
      return NextResponse.json({ error: 'History record not found' }, { status: 404 });
    }

    let snapshot;
    let projectId;
    try {
      // Parse and validate snapshot structure
      // The column is jsonb, so pg has already parsed it. Older rows could be
      // a JSON string inside the jsonb, which still needs one parse.
      const stored = historyRes[0].snapshot;
      snapshot = typeof stored === 'string' ? JSON.parse(stored) : stored;
      projectId = historyRes[0].project_id;

      // Validate projectId
      if (!validateProjectId(String(projectId))) {
        return NextResponse.json({ error: 'Invalid project ID in snapshot' }, { status: 400 });
      }
    } catch (e) {
      return NextResponse.json({ error: 'Invalid snapshot format' }, { status: 400 });
    }

    // Prototype Pollution Protection: Only extract expected fields
    const allowedFields = ['title', 'tagline', 'challenge', 'solution', 'impact', 'technologies', 'category', 'icon_name', 'year', 'link', 'project_url', 'thumbnail_url'];
    const safeSnapshot: any = {};

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(snapshot, field)) {
        safeSnapshot[field] = snapshot[field];
      }
    }

    // Only the title is required. The owner can clear the category, and a save
    // stores it as null, so a version with no category is a real version.
    if (!safeSnapshot.title) {
      return NextResponse.json({ error: 'Snapshot missing required fields' }, { status: 400 });
    }

    const result = await secureDb.query(
      `UPDATE projects SET
        title = $1, tagline = $2, challenge = $3, solution = $4,
        impact = $5, technologies = $6, category = $7,
        icon_name = $8, year = $9, link = $10,
        project_url = CASE WHEN $14::boolean THEN $11::text ELSE project_url END,
        thumbnail_url = CASE WHEN $15::boolean THEN $12::text ELSE thumbnail_url END,
        updated_at = NOW()
       WHERE id = $13
       RETURNING *`,
      [
        safeSnapshot.title,
        safeSnapshot.tagline || '',
        safeSnapshot.challenge || '',
        safeSnapshot.solution || '',
        JSON.stringify(safeSnapshot.impact || []),
        JSON.stringify(safeSnapshot.technologies || []),
        safeSnapshot.category || null,
        safeSnapshot.icon_name || '',
        // A year that was cleared comes back empty. Only an early version with
        // no year at all gets the current one.
        'year' in safeSnapshot ? safeSnapshot.year || null : new Date().getFullYear(),
        safeSnapshot.link || '',
        safeSnapshot.project_url ?? null,
        safeSnapshot.thumbnail_url ?? null,
        parseInt(String(projectId)),
        // Early snapshots predate these two columns, so a missing key keeps the
        // current value. A key that is present and null is a real empty value.
        'project_url' in safeSnapshot,
        'thumbnail_url' in safeSnapshot
      ]
    );

    publicContentChanged();
    const restoredProject = result[0];

    // Save a new history record indicating this restoration
    await secureDb.query(
      `INSERT INTO project_history (project_id, snapshot) VALUES ($1, $2)`,
      [parseInt(String(projectId)), JSON.stringify(restoredProject)]
    );

    return NextResponse.json(restoredProject);
  } catch (error) {
    console.error('Database error:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}, { requireAdmin: true, requireCSRF: true });
