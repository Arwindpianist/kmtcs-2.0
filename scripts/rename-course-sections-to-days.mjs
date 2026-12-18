/**
 * Rename structured course content "Section N" titles to "Day N".
 * Usage: node scripts/rename-course-sections-to-days.mjs [--dry-run]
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

function rewriteTitles(raw) {
  let doc;
  try {
    doc = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!doc || doc.version !== 1 || !Array.isArray(doc.sections)) return null;

  let changed = false;
  const sections = doc.sections.map((section, index) => {
    const title = String(section?.title || '').trim();
    let nextTitle = title;

    if (/^Section\s+\d+$/i.test(title)) {
      nextTitle = `Day ${index + 1}`;
    } else if (/^Section\s+\d+\s*:/i.test(title)) {
      nextTitle = title.replace(/^Section\s+(\d+)/i, 'Day $1');
    } else if (!title) {
      nextTitle = `Day ${index + 1}`;
    }

    if (nextTitle !== title) changed = true;
    return {
      title: nextTitle,
      body: String(section?.body || ''),
    };
  });

  if (!changed) return null;
  return JSON.stringify({ version: 1, sections });
}

async function migrateTable(table) {
  const rows = await sql.query(`SELECT id, title, course_contents FROM ${table}`);
  let updated = 0;
  const samples = [];

  for (const row of rows) {
    const raw = String(row.course_contents || '').trim();
    if (!raw.startsWith('{')) continue;
    const next = rewriteTitles(raw);
    if (!next) continue;
    samples.push({ title: row.title, before: raw.slice(0, 80), after: next.slice(0, 80) });
    if (!dryRun) {
      await sql.query(`UPDATE ${table} SET course_contents = $1 WHERE id = $2`, [next, row.id]);
    }
    updated += 1;
  }

  return { table, scanned: rows.length, updated, samples: samples.slice(0, 6) };
}

const tech = await migrateTable('technical_trainings');
const nonTech = await migrateTable('non_technical_trainings');
console.log(JSON.stringify({ dryRun, tech, nonTech }, null, 2));
