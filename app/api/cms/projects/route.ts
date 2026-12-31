import { NextResponse } from 'next/server';
import { secureDb } from '@/lib/security/database';
import { SecurityValidator } from '@/lib/security/validation';
import { createSecureAPIHandler } from '@/lib/security/middleware';
import { publicContentChanged } from '@/lib/publish';

export const GET = createSecureAPIHandler(async () => {
  try {
    const result = await secureDb.query('SELECT * FROM projects ORDER BY sort_order ASC, created_at DESC');
    return NextResponse.json(result);
  } catch (error) {
    console.error('Database error:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}, { requireAdmin: true });

export const POST = createSecureAPIHandler(async (request: Request) => {
  try {
    const body = await request.json();
    
    // Validate and sanitize input
    const validation = SecurityValidator.validateProjectInput(body);
    if (!validation.isValid) {
      return NextResponse.json({ error: 'Validation failed', details: validation.errors }, { status: 400 });
    }
    
    const sanitized = validation.sanitized!;
    if (!sanitized.title) {
      return NextResponse.json({ error: 'Validation failed', details: ['A project must have a title'] }, { status: 400 });
    }

    const result = await secureDb.query(
      `INSERT INTO projects (title, tagline, challenge, solution, impact, technologies, category, icon_name, year, link, project_url, thumbnail_url, snapshot_url, has_snapshot)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING *`,
      [
        sanitized.title, sanitized.tagline, sanitized.challenge, sanitized.solution,
        JSON.stringify(sanitized.impact), JSON.stringify(sanitized.technologies),
        sanitized.category, sanitized.icon_name, sanitized.year, sanitized.link,
        sanitized.project_url || null, sanitized.thumbnail_url || null,
        sanitized.snapshot_url || null, sanitized.has_snapshot || false
      ]
    );

    // Before the history insert, so a failure there cannot leave a stale page.
    publicContentChanged();

    // Save initial history snapshot
    const newProject = result[0];
    await secureDb.query(
        `INSERT INTO project_history (project_id, snapshot) VALUES ($1, $2)`,
        [newProject.id, JSON.stringify(newProject)]
    );
    
    return NextResponse.json(newProject);
  } catch (error) {
    console.error('Database error:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}, { requireAdmin: true, requireCSRF: true });

export const PUT = createSecureAPIHandler(async (request: Request) => {
    try {
        const body = await request.json();
        
        // Validate and sanitize input
        const validation = SecurityValidator.validateProjectInput(body);
        if (!validation.isValid) {
            return NextResponse.json({ error: 'Validation failed', details: validation.errors }, { status: 400 });
        }
        
        const sanitized = validation.sanitized!;
        const { id } = sanitized;
        if (!id) {
            return NextResponse.json({ error: 'Validation failed', details: ['Invalid ID'] }, { status: 400 });
        }
        if (Object.keys(sanitized).length === 1) {
            return NextResponse.json({ error: 'Validation failed', details: ['Nothing to change'] }, { status: 400 });
        }

        const fields = Object.keys(sanitized).filter(key => key !== 'id').map((key, i) => {
            if (key === 'impact' || key === 'technologies') {
                 return `${key} = $${i + 2}::jsonb`;
            }
            return `${key} = $${i + 2}`;
        });
        
        const values = Object.values(sanitized).filter((_, index) => index !== Object.keys(sanitized).indexOf('id')).map(val => {
             if (Array.isArray(val)) return JSON.stringify(val);
             return val;
        });

        const query = `UPDATE projects SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $1 RETURNING *`;
        const result = await secureDb.query(query, [id, ...values]);
        if (result.length === 0) {
            return NextResponse.json({ error: 'Project not found' }, { status: 404 });
        }

        publicContentChanged();

        // Save history snapshot
        const updatedProject = result[0];
        await secureDb.query(
            `INSERT INTO project_history (project_id, snapshot) VALUES ($1, $2)`,
            [updatedProject.id, JSON.stringify(updatedProject)]
        );

        return NextResponse.json(updatedProject);
    } catch (error) {
        console.error('Database error:', error);
        return NextResponse.json({ error: 'Database error' }, { status: 500 });
    }
}, { requireAdmin: true, requireCSRF: true });

export const DELETE = createSecureAPIHandler(async (request: Request) => {
    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        
        if (!id || !/^[0-9]+$/.test(id)) {
            return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
        }
        
        await secureDb.query('DELETE FROM projects WHERE id = $1', [id]);
        publicContentChanged();
        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: 'Database error' }, { status: 500 });
    }
}, { requireAdmin: true, requireCSRF: true });
