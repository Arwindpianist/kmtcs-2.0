/**
 * Scrub duration/day numbering from training description + course_contents
 * so local (3-day) / international (partner duration) presentation can own duration.
 *
 * Usage: node scripts/scrub-training-day-copy.mjs [--dry-run]
 */
import { readFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  try {
    const env = readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
    const match = env.match(/^DATABASE_URL=(.+)$/m);
    if (match) return match[1].trim().replace(/^["']|["']$/g, '');
  } catch {
    // ignore
  }
  throw new Error('DATABASE_URL not found');
}

const dryRun = process.argv.includes('--dry-run');
const sql = neon(loadDatabaseUrl());

const DAY_WORD = '(?:one|two|three|four|five|six|seven|1|2|3|4|5|6|7)';

function scrubDescription(input) {
  if (!input) return input;
  let text = String(input);

  // "This 2-day training/course/..." / "This intensive 3-day course..."
  text = text.replace(
    new RegExp(
      `\\b(This|this|An|an|A|a|Join us for an|Join us for a)\\s+((?:intensive|comprehensive|well-structured|engaging|beginner-level)\\s+)?${DAY_WORD}[\\s-]*days?\\s+`,
      'gi'
    ),
    (_, lead, adj) => `${lead} ${adj || ''}`
  );

  // "is a 2-day course" / "is a two-day program"
  text = text.replace(
    new RegExp(`\\bis\\s+a\\s+${DAY_WORD}[\\s-]*days?\\s+`, 'gi'),
    'is a '
  );

  // "Over the next three days," / "over these 2 days,"
  text = text.replace(
    new RegExp(
      `\\bOver the next ${DAY_WORD}\\s+days,\\s*`,
      'gi'
    ),
    'During this course, '
  );
  text = text.replace(
    new RegExp(`\\bover (?:the next|these) ${DAY_WORD}\\s+days\\b`, 'gi'),
    'during this course'
  );

  // leftover "2-day training/course/program/workshop/programme"
  text = text.replace(
    new RegExp(
      `\\b${DAY_WORD}[\\s-]*days?\\s+(training|course|program|programme|workshop)\\b`,
      'gi'
    ),
    '$1'
  );

  // "comprehensive 3 days course"
  text = text.replace(
    new RegExp(`\\b${DAY_WORD}\\s+days\\s+(course|training|program|programme|workshop)\\b`, 'gi'),
    '$1'
  );

  // bare "X-day" / "X days" duration leftovers
  text = text.replace(new RegExp(`\\b${DAY_WORD}[\\s-]*days?\\b`, 'gi'), '');

  // tidy whitespace / punctuation artifacts
  text = text
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/([“"'])\s+/g, '$1')
    .replace(/([,”"'])(?=[A-Za-z])/g, '$1 ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s+”/g, '”')
    .trim();

  // Fix leading capitalization after scrub
  text = text.replace(/^this\s+/i, 'This ');

  return text;
}

function scrubCourseContents(input) {
  if (!input) return input;
  let text = String(input);

  // "Day 1: Title" / "Day 2 - Title" / "DAY 3. Title" at line starts or mid-block
  text = text.replace(/(^|[\n\r])(\s*)Day\s*\d+\s*[:.\-–—]\s*/gi, '$1$2');

  // Standalone "Day 2" section markers
  text = text.replace(/(^|[\n\r])(\s*)Day\s*\d+\s*(?=[\n\r])/gi, '$1$2');

  // "Day 1 Title" without punctuation
  text = text.replace(/(^|[\n\r])(\s*)Day\s*\d+\s+(?=[A-Z])/gi, '$1$2');

  // Inline duration phrases in contents if present
  text = text.replace(
    new RegExp(`\\b${DAY_WORD}[\\s-]*days?\\s+(training|course|program|programme|workshop)\\b`, 'gi'),
    '$1'
  );
  text = text.replace(new RegExp(`\\b${DAY_WORD}[\\s-]*days?\\b`, 'gi'), '');

  text = text.replace(/[ \t]{2,}/g, ' ');
  text = text.replace(/\n{3,}/g, '\n\n');
  return text.trim();
}

function remainingDurationHits(description, courseContents) {
  const desc = String(description || '');
  const contents = String(courseContents || '');
  const durationPhrase =
    /(^|[^0-9A-Za-z])(?:one|two|three|four|five|six|seven|\d+)[\s-]*days?(?![0-9A-Za-z])/i;
  return (
    /\bDay\s*\d+\b/i.test(contents) ||
    /\bDay\s*\d+\b/i.test(desc) ||
    durationPhrase.test(desc) ||
    durationPhrase.test(contents)
  );
}

async function scrubTable(table) {
  const rows = await sql.query(
    `SELECT id, title, description, course_contents FROM ${table}`
  );
  let updated = 0;
  const samples = [];

  for (const row of rows) {
    const nextDescription = scrubDescription(row.description);
    const nextContents = scrubCourseContents(row.course_contents);
    const changed =
      nextDescription !== (row.description || null) ||
      nextContents !== (row.course_contents || null);

    if (!changed) continue;

    samples.push({
      table,
      title: row.title,
      descriptionBefore: String(row.description || '').slice(0, 140),
      descriptionAfter: String(nextDescription || '').slice(0, 140),
      contentsHadDayHeading: /\bDay\s*\d+/i.test(String(row.course_contents || '')),
      stillDirty: remainingDurationHits(nextDescription, nextContents),
    });

    if (!dryRun) {
      await sql.query(
        `UPDATE ${table}
         SET description = $1, course_contents = $2
         WHERE id = $3`,
        [nextDescription, nextContents, row.id]
      );
    }
    updated += 1;
  }

  return { updated, samples };
}

async function scrubSnapshots() {
  const events = await sql.query(
    `SELECT id, training_snapshot
     FROM calendar_events
     WHERE training_snapshot IS NOT NULL`
  );

  let updated = 0;
  for (const event of events) {
    const snap = event.training_snapshot;
    if (!snap || typeof snap !== 'object') continue;

    const next = { ...snap };
    let changed = false;

    if (typeof next.description === 'string') {
      const scrubbed = scrubDescription(next.description);
      if (scrubbed !== next.description) {
        next.description = scrubbed;
        changed = true;
      }
    }
    if (typeof next.course_contents === 'string') {
      const scrubbed = scrubCourseContents(next.course_contents);
      if (scrubbed !== next.course_contents) {
        next.course_contents = scrubbed;
        changed = true;
      }
    }

    if (!changed) continue;
    if (!dryRun) {
      await sql.query(
        `UPDATE calendar_events SET training_snapshot = $1::jsonb WHERE id = $2`,
        [JSON.stringify(next), event.id]
      );
    }
    updated += 1;
  }
  return updated;
}

const tech = await scrubTable('technical_trainings');
const nonTech = await scrubTable('non_technical_trainings');
const snapshots = await scrubSnapshots();

let remaining = [];
if (!dryRun) {
  remaining = await sql.query(`
    WITH rows AS (
      SELECT 'technical_trainings' AS tbl, title, description, course_contents FROM technical_trainings
      UNION ALL
      SELECT 'non_technical_trainings', title, description, course_contents FROM non_technical_trainings
    )
    SELECT tbl, title
    FROM rows
    WHERE description ~* '(^|[^0-9A-Za-z])(one|two|three|four|five|six|seven|[0-9]+)[\\s-]*days?([^0-9A-Za-z]|$)'
       OR course_contents ~* '(^|[\\n\\r])\\s*Day\\s*[0-9]+'
       OR course_contents ~* '(^|[^0-9A-Za-z])(one|two|three|four|five|six|seven|[0-9]+)[\\s-]*days?([^0-9A-Za-z]|$)'
    ORDER BY tbl, title
  `);
} else {
  remaining = [...tech.samples, ...nonTech.samples]
    .filter((s) => s.stillDirty)
    .map((s) => ({ tbl: s.table, title: s.title }));
}

console.log(
  JSON.stringify(
    {
      dryRun,
      technicalUpdated: tech.updated,
      nonTechnicalUpdated: nonTech.updated,
      calendarSnapshotsUpdated: snapshots,
      remainingHits: remaining,
      samples: [...tech.samples, ...nonTech.samples].slice(0, 8),
    },
    null,
    2
  )
);
