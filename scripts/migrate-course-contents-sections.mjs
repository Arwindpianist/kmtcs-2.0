/**
 * Convert legacy plain-text course_contents into structured JSON sections.
 * Usage: node scripts/migrate-course-contents-sections.mjs [--dry-run]
 */
import { readFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// Use compiled-free inline helpers (kept in sync with app/lib/courseContents.ts)
function serializeCourseContents(sections) {
  const cleaned = sections
    .map((section) => ({
      title: String(section.title || '').trim(),
      body: String(section.body || '').trim(),
    }))
    .filter((section) => section.title || section.body);
  if (cleaned.length === 0) return '';
  return JSON.stringify({ version: 1, sections: cleaned });
}

function splitLegacyPlainText(raw) {
  const text = String(raw).replace(/\r\n/g, '\n').trim();
  if (!text) return [];

  const headingRegex =
    /(?:^|\n)(?:\s*)((?:Day|Session|Module|Section)\s+\d+)\s*[:.\-–—]?\s*([^\n]*)/gi;
  const matches = [...text.matchAll(headingRegex)];

  if (matches.length === 0) {
    const blocks = text.split(/\n{2,}/).map((block) => block.trim()).filter(Boolean);
    if (blocks.length >= 2) {
      return blocks.map((block, index) => {
        const lines = block.split('\n');
        const first = lines[0]?.trim() || `Day ${index + 1}`;
        const looksLikeTitle = first.length <= 80 && !first.startsWith('-') && !first.startsWith('•');
        if (looksLikeTitle && lines.length > 1) {
          return { title: first, body: lines.slice(1).join('\n').trim() };
        }
        return { title: `Day ${index + 1}`, body: block };
      });
    }
    return [{ title: 'Day 1', body: text }];
  }

  const sections = [];
  const firstIndex = matches[0].index ?? 0;
  const preamble = text.slice(0, firstIndex).trim();
  if (preamble) {
    const preambleLines = preamble.split('\n');
    sections.push({
      title: preambleLines[0]?.trim() || 'Overview',
      body: preambleLines.slice(1).join('\n').trim() || preamble,
    });
  }

  for (let i = 0; i < matches.length; i += 1) {
    const match = matches[i];
    const label = String(match[1] || '').trim();
    const restTitle = String(match[2] || '').trim();
    const title = restTitle ? `${label}: ${restTitle}` : label;
    const start = (match.index ?? 0) + match[0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length;
    sections.push({ title, body: text.slice(start, end).trim() });
  }
  return sections;
}

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const env = readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
  const match = env.match(/^DATABASE_URL=(.+)$/m);
  if (!match) throw new Error('DATABASE_URL not found');
  return match[1].trim().replace(/^["']|["']$/g, '');
}

const dryRun = process.argv.includes('--dry-run');
const sql = neon(loadDatabaseUrl());

async function migrateTable(table) {
  const rows = await sql.query(`SELECT id, title, course_contents FROM ${table}`);
  let updated = 0;
  const samples = [];

  for (const row of rows) {
    const raw = String(row.course_contents || '').trim();
    if (!raw) continue;
    if (raw.startsWith('{') && raw.includes('"version":1')) continue;

    const sections = splitLegacyPlainText(raw).filter((s) => s.title || s.body);
    if (sections.length === 0) continue;
    const next = serializeCourseContents(sections);
    if (!next || next === raw) continue;

    samples.push({ title: row.title, sections: sections.length });
    if (!dryRun) {
      await sql.query(`UPDATE ${table} SET course_contents = $1 WHERE id = $2`, [next, row.id]);
    }
    updated += 1;
  }

  return { table, scanned: rows.length, updated, samples: samples.slice(0, 5) };
}

// silence unused require lint in some environments
void require;

const tech = await migrateTable('technical_trainings');
const nonTech = await migrateTable('non_technical_trainings');
console.log(JSON.stringify({ dryRun, tech, nonTech }, null, 2));
