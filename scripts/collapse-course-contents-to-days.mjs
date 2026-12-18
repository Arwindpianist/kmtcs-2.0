/**
 * Collapse over-split course_contents JSON into Day 1..N agenda blocks (default 3).
 * Usage: node scripts/collapse-course-contents-to-days.mjs [--dry-run] [--days=3]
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
const daysArg = process.argv.find((arg) => arg.startsWith('--days='));
const targetDays = Math.max(1, Number.parseInt(daysArg?.split('=')[1] || '3', 10) || 3);
const sql = neon(loadDatabaseUrl());

function collapseToDays(sections, maxDays) {
  const cleaned = (sections || [])
    .map((section) => ({
      title: String(section?.title || '').trim(),
      body: String(section?.body || '').trim(),
    }))
    .filter((section) => section.title || section.body);

  if (cleaned.length === 0) return [];

  // Already sensible day count
  if (cleaned.length <= maxDays) {
    return cleaned.map((section, index) => {
      if (/^Day\s+\d+/i.test(section.title)) return section;
      return {
        title: section.title ? `Day ${index + 1}: ${section.title}` : `Day ${index + 1}`,
        body: section.body,
      };
    });
  }

  const chunkSize = Math.ceil(cleaned.length / maxDays);
  const days = [];

  for (let dayIndex = 0; dayIndex < maxDays; dayIndex += 1) {
    const slice = cleaned.slice(dayIndex * chunkSize, (dayIndex + 1) * chunkSize);
    if (slice.length === 0) continue;

    const body = slice
      .map((section) => {
        const heading = section.title.replace(/^Day\s+\d+\s*[:.\-–—]?\s*/i, '').trim();
        if (heading && section.body) return `${heading}\n${section.body}`;
        return heading || section.body;
      })
      .filter(Boolean)
      .join('\n\n');

    days.push({
      title: `Day ${dayIndex + 1}`,
      body,
    });
  }

  return days;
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

    const beforeCount = doc.sections.length;
    if (beforeCount <= targetDays) {
      // Still normalize titles to Day N when needed
      const normalized = collapseToDays(doc.sections, targetDays);
      const next = JSON.stringify({ version: 1, sections: normalized });
      if (next === raw) continue;
      if (!dryRun) {
        await sql.query(`UPDATE ${table} SET course_contents = $1 WHERE id = $2`, [next, row.id]);
      }
      updated += 1;
      samples.push({ title: row.title, before: beforeCount, after: normalized.length });
      continue;
    }

    const collapsed = collapseToDays(doc.sections, targetDays);
    const next = JSON.stringify({ version: 1, sections: collapsed });
    if (!dryRun) {
      await sql.query(`UPDATE ${table} SET course_contents = $1 WHERE id = $2`, [next, row.id]);
    }
    updated += 1;
    samples.push({ title: row.title, before: beforeCount, after: collapsed.length });
  }

  return { table, scanned: rows.length, updated, samples: samples.slice(0, 10) };
}

const tech = await migrateTable('technical_trainings');
const nonTech = await migrateTable('non_technical_trainings');
console.log(JSON.stringify({ dryRun, targetDays, tech, nonTech }, null, 2));
