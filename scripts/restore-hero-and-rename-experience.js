#!/usr/bin/env node
/**
 * Puts the hero copy back to the version that predates the redesign, and
 * renames the Experience section.
 *
 * The hero's original headline, strapline, description and rotating phrases
 * were overwritten by scripts/seed-hero-copy.js. The pre-change version is
 * still in `content_history`, so this reads it from there rather than from a
 * hardcoded copy in this file: whatever was actually live is the thing to
 * restore, not my reconstruction of it.
 *
 * `credentials` is deliberately carried forward from the current row. The
 * credential belt stays, so the field it reads has to stay with it.
 *
 * Preview and production share one database, so this changes the live site
 * too. Every write is double-written to content_history first, which is what
 * made this restore possible in the first place.
 *
 * You choose the revision. Rotating phrases can also be saved on the redesigned
 * copy, so having them does not prove that a revision is an old one.
 *
 *   node scripts/restore-hero-and-rename-experience.js                          # list
 *   node scripts/restore-hero-and-rename-experience.js --history-id 12          # dry run
 *   node scripts/restore-hero-and-rename-experience.js --history-id 12 --commit
 */

const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });

const COMMIT = process.argv.includes('--commit');
const idFlag = process.argv.indexOf('--history-id');
const HISTORY_ID = idFlag === -1 ? null : Number(process.argv[idFlag + 1]);
if (HISTORY_ID !== null && !(Number.isInteger(HISTORY_ID) && HISTORY_ID > 0)) {
  console.error('--history-id needs the number of a revision');
  process.exit(1);
}
if (COMMIT && HISTORY_ID === null) {
  console.error('--commit needs --history-id <id>. Run without arguments to list the revisions.');
  process.exit(1);
}
const EXPERIENCE_TITLE = 'Work Experiences';

/** Fields the restored hero layout reads. */
const RESTORE_KEYS = ['headline', 'subheadline', 'description', 'typing_phrases', 'curved_text'];

/** The revisions that carry the old fields, newest first. */
async function listRevisions(client) {
  const { rows } = await client.query(
    'SELECT id, created_at, content FROM content_history WHERE section_key = $1 ORDER BY id DESC LIMIT 50',
    ['hero']
  );
  const usable = rows.filter((row) => row.content?.typing_phrases !== undefined);
  if (usable.length === 0) throw new Error('no history entry with the pre-redesign hero fields');
  console.log('Hero revisions that can be restored, newest first:');
  for (const row of usable) {
    console.log(`  ${row.id}  ${new Date(row.created_at).toISOString()}  ${JSON.stringify(row.content.headline)}`);
  }
  console.log('\nRe-run with --history-id <id> to see what one of them changes.');
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  try {
    if (HISTORY_ID === null) {
      await listRevisions(client);
      return;
    }

    await client.query('BEGIN');
    // Locked, so a save from the CMS cannot land between this read and the
    // write below and then be lost.
    const current = await client.query(
      'SELECT section_key, content FROM content_sections WHERE section_key = ANY($1) ORDER BY section_key FOR UPDATE',
      [['experience', 'hero']]
    );
    const row = (key) => current.rows.find((entry) => entry.section_key === key);
    if (!row('hero')) throw new Error('no hero row');
    if (!row('experience')) throw new Error('no experience row');
    const live = row('hero').content || {};
    const liveExperience = row('experience').content || {};

    const history = await client.query(
      'SELECT id, content FROM content_history WHERE section_key = $1 AND id = $2',
      ['hero', HISTORY_ID]
    );
    const source = history.rows[0];
    if (!source) throw new Error(`history entry ${HISTORY_ID} is not a hero revision`);
    if (source.content?.typing_phrases === undefined) {
      throw new Error(`history entry ${HISTORY_ID} does not have the pre-redesign hero fields`);
    }

    const restored = { ...live };
    for (const key of RESTORE_KEYS) {
      if (typeof source.content[key] !== 'undefined') restored[key] = source.content[key];
    }
    // Retired by the restored layout; leaving them would let a stale tagline
    // win over the strapline it falls back from.
    delete restored.tagline;
    const experience = { ...liveExperience, title: EXPERIENCE_TITLE };

    console.log(`hero: restoring from content_history id ${source.id}`);
    for (const key of RESTORE_KEYS) {
      const before = JSON.stringify(live[key]);
      const after = JSON.stringify(restored[key]);
      if (before !== after) console.log(`  ${key}:\n    was ${before}\n    now ${after}`);
    }
    console.log(`  credentials kept: ${(restored.credentials || []).length} entries`);
    console.log(`experience: title ${JSON.stringify(liveExperience.title)} -> ${JSON.stringify(EXPERIENCE_TITLE)}`);

    if (!COMMIT) {
      console.log('\nDry run. Re-run with --commit to write.');
      return;
    }

    for (const [key, before, after] of [
      ['hero', live, restored],
      ['experience', liveExperience, experience],
    ]) {
      // History first, so the current values are recoverable the same way
      // these are being recovered now.
      await client.query('INSERT INTO content_history (section_key, content) VALUES ($1, $2)', [
        key,
        JSON.stringify(before),
      ]);
      await client.query(
        'UPDATE content_sections SET content = $1, updated_at = NOW() WHERE section_key = $2',
        [JSON.stringify(after), key]
      );
    }
    await client.query('COMMIT');
    console.log('\nWritten.');
  } finally {
    // Ends a dry run or a failed run, and does nothing after a commit.
    await client.query('ROLLBACK').catch(() => {});
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error('Failed:', error.message);
  process.exit(1);
});
