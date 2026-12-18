export type CourseContentSection = {
  title: string;
  body: string;
};

export type CourseContentsDocument = {
  version: 1;
  sections: CourseContentSection[];
};

const MAX_DISPLAY_PARTS = 6;

function asSectionField(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value == null) return '';
  return String(value);
}

/** Accept versioned JSON even when some sections omit title/body. */
export function isCourseContentsDocument(value: unknown): value is CourseContentsDocument {
  if (!value || typeof value !== 'object') return false;
  const doc = value as Record<string, unknown>;
  if (Number(doc.version) !== 1 || !Array.isArray(doc.sections)) return false;
  return doc.sections.every(
    (section) => section && typeof section === 'object' && !Array.isArray(section)
  );
}

export function serializeCourseContents(sections: CourseContentSection[]): string {
  const cleaned = sections
    .map((section) => ({
      title: section.title.trim(),
      body: section.body.trim(),
    }))
    .filter((section) => section.title || section.body);

  if (cleaned.length === 0) return '';

  const doc: CourseContentsDocument = { version: 1, sections: cleaned };
  return JSON.stringify(doc);
}

export function defaultCourseContentSections(count = 3): CourseContentSection[] {
  return Array.from({ length: count }, (_, index) => ({
    title: `Part ${index + 1}`,
    body: '',
  }));
}

/** Strip Day/Part/Section numbering prefix from a title. */
export function stripPartPrefix(title: string): string {
  return title.replace(/^(?:Day|Part|Section)\s+\d+\s*[:.\-–—]?\s*/i, '').trim();
}

/** Normalize stored Day/Section titles to Part N (optionally keeping a subtitle). */
export function toPartTitle(title: string, index: number): string {
  const trimmed = title.trim();
  if (!trimmed) return `Part ${index + 1}`;

  const numbered = trimmed.match(/^(?:Day|Part|Section)\s+(\d+)\s*[:.\-–—]?\s*(.*)$/i);
  if (numbered) {
    const subtitle = String(numbered[2] || '').trim();
    return subtitle ? `Part ${index + 1}: ${subtitle}` : `Part ${index + 1}`;
  }

  return `Part ${index + 1}: ${trimmed}`;
}

/** If import/legacy produced too many fragments, fold into at most maxParts blocks. */
export function collapseExcessDays(
  sections: CourseContentSection[],
  maxParts = 3
): CourseContentSection[] {
  const cleaned = sections.filter((section) => section.title.trim() || section.body.trim());
  if (cleaned.length === 0) return [];
  if (cleaned.length <= maxParts) {
    return cleaned.map((section, index) => ({
      ...section,
      title: toPartTitle(section.title, index),
    }));
  }

  const chunkSize = Math.ceil(cleaned.length / maxParts);
  const parts: CourseContentSection[] = [];

  for (let partIndex = 0; partIndex < maxParts; partIndex += 1) {
    const slice = cleaned.slice(partIndex * chunkSize, (partIndex + 1) * chunkSize);
    if (slice.length === 0) continue;
    const body = slice
      .map((section) => {
        const heading = stripPartPrefix(section.title);
        if (heading && section.body.trim()) return `${heading}\n${section.body.trim()}`;
        return heading || section.body.trim();
      })
      .filter(Boolean)
      .join('\n\n');
    parts.push({ title: `Part ${partIndex + 1}`, body });
  }

  return parts;
}

function splitLegacyPlainText(raw: string): CourseContentSection[] {
  const text = raw.replace(/\r\n/g, '\n').trim();
  if (!text) return defaultCourseContentSections();

  // Split on explicit Part/Day N headings — never every Session/Module.
  const partRegex = /(?:^|\n)(?:\s*)((?:Part|Day)\s+\d+)\s*[:.\-–—]?\s*([^\n]*)/gi;
  const partMatches = [...text.matchAll(partRegex)];

  if (partMatches.length > 0) {
    const sections: CourseContentSection[] = [];
    const firstIndex = partMatches[0].index ?? 0;
    const preamble = text.slice(0, firstIndex).trim();
    if (preamble) {
      sections.push({ title: 'Part 1', body: preamble });
    }

    for (let i = 0; i < partMatches.length; i += 1) {
      const match = partMatches[i];
      const restTitle = String(match[2] || '').trim();
      const title = restTitle ? `Part ${i + 1}: ${restTitle}` : `Part ${i + 1}`;
      const start = (match.index ?? 0) + match[0].length;
      const end =
        i + 1 < partMatches.length ? (partMatches[i + 1].index ?? text.length) : text.length;
      const body = text.slice(start, end).trim();
      sections.push({ title, body });
    }

    return ensureMinimumSections(collapseExcessDays(sections));
  }

  // Legacy blob with Session/Module headings: keep as one readable Part 1 body.
  return ensureMinimumSections([{ title: 'Part 1', body: text }]);
}

function ensureMinimumSections(sections: CourseContentSection[], min = 3): CourseContentSection[] {
  const next = [...sections];
  while (next.length < min) {
    next.push({ title: `Part ${next.length + 1}`, body: '' });
  }
  return next;
}

function normalizeParsedSections(
  sections: CourseContentSection[],
  padTo: number
): CourseContentSection[] {
  // Guard against over-split legacy JSON still in the DB.
  const collapsed =
    sections.length > MAX_DISPLAY_PARTS ? collapseExcessDays(sections, 3) : sections;
  const renamed = collapsed.map((section, index) => ({
    ...section,
    title: toPartTitle(section.title, index),
  }));
  return padTo > 0
    ? ensureMinimumSections(renamed, padTo)
    : renamed.filter((s) => s.title || s.body);
}

/** Parse stored course_contents (structured JSON or legacy plain text) into sections for editing/display. */
export function parseCourseContents(
  raw: string | null | undefined,
  options?: { padTo?: number }
): CourseContentSection[] {
  const padTo = options?.padTo ?? 0;
  const text = String(raw || '').trim();
  if (!text) {
    return padTo > 0 ? defaultCourseContentSections(padTo) : [];
  }

  if (text.startsWith('{') && /"version"\s*:/.test(text) && /"sections"\s*:/.test(text)) {
    try {
      const parsed = JSON.parse(text) as unknown;
      if (isCourseContentsDocument(parsed)) {
        const sections = (parsed as CourseContentsDocument).sections.map((section) => {
          const row = section as unknown as Record<string, unknown>;
          return {
            title: asSectionField(row.title),
            body: asSectionField(row.body ?? row.content),
          };
        });
        return normalizeParsedSections(sections, padTo);
      }
    } catch {
      // fall through to legacy
    }
  }

  // Also accept bare array JSON
  if (text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text) as unknown;
      if (Array.isArray(parsed) && parsed.every((item) => item && typeof item === 'object')) {
        const sections = parsed.map((item, index) => {
          const row = item as Record<string, unknown>;
          return {
            title: asSectionField(row.title) || `Part ${index + 1}`,
            body: asSectionField(row.body ?? row.content),
          };
        });
        return normalizeParsedSections(sections, padTo);
      }
    } catch {
      // fall through
    }
  }

  const legacy = collapseExcessDays(splitLegacyPlainText(text));
  return padTo > 0 ? ensureMinimumSections(legacy, padTo) : legacy.filter((s) => s.title || s.body);
}

/** Flatten sections back to readable plain text (emails, markdown, calendar). */
export function courseContentsToPlainText(raw: string | null | undefined): string {
  const sections = parseCourseContents(raw);
  if (sections.length === 0) return String(raw || '').trim();
  return sections
    .map((section) => {
      const title = section.title.trim();
      const body = section.body.trim();
      if (title && body) return `${title}\n\n${body}`;
      return title || body;
    })
    .filter(Boolean)
    .join('\n\n');
}
