/**
 * Rename structured course content "Day N" / "Section N" titles to "Part N".
 * Usage: node scripts/rename-course-days-to-parts.mjs [--dry-run]
 */
import { readFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const env = readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
  const match = env.match(/^DATABASE_URL=(.+)$/m);
  if (!match) throw new Error('DATABASE_URL not found');
  return match[1].trim().replace(/^["']|["']$/g, '');
}

const dryRun = process.argv.includes('--dry-run');
const sql = neon(loadDatabaseUrl());

function toPartTitle(title, index) {
  const trimmed = String(title || '').trim();
  if (!trimmed) return `Part ${index + 1}`;
  const numbered = trimmed.match(/^(?:Day|Part|Section)\s+(\d+)\s*[:.\-–—]?\s*(.*)$/i);
  if (numbered) {
    const subtitle = String(numbered[2] || '').trim();
    return subtitle ? `Part ${index + 1}: ${subtitle}` : `Part ${index + 1}`;
  }
  return `Part ${index + 1}: ${trimmed}`;
}

async function migrateTable(table) {
  const rows = await sql.query(`SELECT id, title, course_contents FROM ${table}`);
  let updated = 0;
  const samples = [];

  for (const row of rows) {
    const raw = String(row.course_contents || '').trim();
    if (!raw.startsWith('{')) continue;

    let doc;
    try {
      doc = JSON.parse(raw);
    } catch {
      continue;
    }
    if (!doc || doc.version !== 1 || !Array.isArray(doc.sections)) continue;

    const nextSections = doc.sections.map((section, index) => ({
      title: toPartTitle(section?.title, index),
      body: String(section?.body || ''),
    }));

    const next = JSON.stringify({ version: 1, sections: nextSections });
    if (next === raw) continue;

    if (!dryRun) {
      await sql.query(`UPDATE ${table} SET course_contents = $1 WHERE id = $2`, [next, row.id]);
    }
    updated += 1;
    if (samples.length < 5) {
      samples.push({
        title: row.title,
        before: doc.sections.map((s) => s.title),
        after: nextSections.map((s) => s.title),
      });
    }
  }

  return { table, scanned: rows.length, updated, samples };
}

const tech = await migrateTable('technical_trainings');
const nonTech = await migrateTable('non_technical_trainings');
console.log(JSON.stringify({ dryRun, tech, nonTech }, null, 2));
