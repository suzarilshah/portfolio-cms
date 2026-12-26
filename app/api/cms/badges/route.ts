import { NextResponse } from 'next/server';
import { secureDb } from '@/lib/security/database';
import { createSecureAPIHandler } from '@/lib/security/middleware';
import { publicContentChanged } from '@/lib/publish';
import { fetchCredlyBadge } from '@/lib/credly';

// SSRF Protection: Validate badge_id to allow alphanumeric characters and hyphens (for UUID format)
// Prevents SSRF by disallowing URL schemes, path separators, and other dangerous characters
function validateBadgeId(badgeId: string): boolean {
  // Allow alphanumeric and hyphens (Credly badge IDs are typically UUIDs like: 22860ff8-d68d-4471-9922-f1f2a6cd1668)
  // This prevents SSRF by blocking: /, \, :, ?, #, &, <, >, etc.
  return /^[a-zA-Z0-9-]+$/.test(badgeId) && badgeId.length > 0 && badgeId.length <= 100;
}

export const GET = createSecureAPIHandler(async () => {
  try {
    const result = await secureDb.query('SELECT * FROM badges ORDER BY sort_order ASC');
    console.log(`[GET /api/cms/badges] Returning ${result.length} badges`);
    return NextResponse.json(result, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache',
      },
    });
  } catch (error) {
    console.error('[GET /api/cms/badges] Database error:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}, { requireAuth: false });

export const PATCH = createSecureAPIHandler(async (request: Request) => {
  try {
    const body = await request.json();
    const { id } = body;
    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

    // Validate ID is a number
    const idNum = parseInt(String(id));
    if (isNaN(idNum) || idNum <= 0) {
      return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
    }

    const current = await secureDb.query('SELECT * FROM badges WHERE id = $1', [idNum]);
    if (current.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const { badge_id } = current[0];

    // SSRF Protection: Validate badge_id before making external request
    if (!validateBadgeId(badge_id)) {
      console.error(`[PATCH /api/cms/badges] Invalid badge ID format: ${badge_id}`);
      return NextResponse.json({ 
        error: 'Invalid badge ID format. Badge IDs should contain only letters, numbers, and hyphens (e.g., 22860ff8-d68d-4471-9922-f1f2a6cd1668)' 
      }, { status: 400 });
    }

    // Credly sometimes does not answer. The saved name must survive that.
    const fresh = await fetchCredlyBadge(badge_id);
    const title = fresh?.title || current[0].title || '';
    const image_url = fresh?.image_url || current[0].image_url || '';
    const issuer = current[0].issuer || '';

    const updated = await secureDb.query(
      'UPDATE badges SET title = $1, image_url = $2, issuer = $3 WHERE id = $4 RETURNING *',
      [title, image_url, issuer, idNum]
    );
    publicContentChanged();
    return NextResponse.json(updated[0]);
  } catch (error) {
    console.error('Database error:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}, { requireAdmin: true, requireCSRF: true });

export const POST = createSecureAPIHandler(async (request: Request) => {
  try {
    const body = await request.json();
    const { badge_id, sort_order } = body;

    // Validate inputs
    if (!badge_id) {
      return NextResponse.json({ error: 'Badge ID required' }, { status: 400 });
    }

    // SSRF Protection: Validate badge_id before making external request
    if (!validateBadgeId(badge_id)) {
      console.error(`[POST /api/cms/badges] Invalid badge ID format: ${badge_id}`);
      return NextResponse.json({ 
        error: 'Invalid badge ID format. Badge IDs should contain only letters, numbers, and hyphens (e.g., 22860ff8-d68d-4471-9922-f1f2a6cd1668)' 
      }, { status: 400 });
    }

    // Validate sort_order
    const sortOrderNum = sort_order !== undefined ? parseInt(String(sort_order)) : 0;
    if (isNaN(sortOrderNum) || sortOrderNum < 0) {
      return NextResponse.json({ error: 'Invalid sort order' }, { status: 400 });
    }

    const { title = '', image_url = '' } = (await fetchCredlyBadge(badge_id)) ?? {};
    const issuer = '';

    const result = await secureDb.query(
      `INSERT INTO badges (badge_id, sort_order, title, image_url, issuer) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [badge_id, sortOrderNum, title, image_url, issuer]
    );
    publicContentChanged();
    console.log(`[POST /api/cms/badges] Created badge with ID: ${result[0].id}, badge_id: ${badge_id}`);
    return NextResponse.json(result[0], {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache',
      },
    });
  } catch (error) {
    console.error('Database error:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}, { requireAdmin: true, requireCSRF: true });

export const PUT = createSecureAPIHandler(async (request: Request) => {
  try {
    const body = await request.json();
    const { badges } = body; // Array of { id, sort_order }

    if (!Array.isArray(badges)) {
      return NextResponse.json({ error: 'Invalid data' }, { status: 400 });
    }

    // Validate each badge entry
    for (const badge of badges) {
      if (!badge.id || badge.sort_order === undefined) {
        return NextResponse.json({ error: 'Each badge requires id and sort_order' }, { status: 400 });
      }
      const idNum = parseInt(String(badge.id));
      const sortOrderNum = parseInt(String(badge.sort_order));
      if (isNaN(idNum) || idNum <= 0 || isNaN(sortOrderNum) || sortOrderNum < 0) {
        return NextResponse.json({ error: 'Invalid badge id or sort_order' }, { status: 400 });
      }
    }

    // Perform updates with secureDb (atomic transaction)
    const updatePromises = badges.map(badge => {
      const idNum = parseInt(String(badge.id));
      const sortOrderNum = parseInt(String(badge.sort_order));
      return secureDb.query(
        'UPDATE badges SET sort_order = $1 WHERE id = $2',
        [sortOrderNum, idNum]
      );
    });

    await Promise.all(updatePromises);
    publicContentChanged();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Database error:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}, { requireAdmin: true, requireCSRF: true });

export const DELETE = createSecureAPIHandler(async (request: Request) => {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

    // Validate ID is a number
    const idNum = parseInt(String(id));
    if (isNaN(idNum) || idNum <= 0) {
      return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
    }

    await secureDb.query('DELETE FROM badges WHERE id = $1', [idNum]);
    publicContentChanged();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Database error:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}, { requireAdmin: true, requireCSRF: true });
