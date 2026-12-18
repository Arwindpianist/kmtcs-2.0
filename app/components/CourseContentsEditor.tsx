'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import {
  defaultCourseContentSections,
  parseCourseContents,
  serializeCourseContents,
  type CourseContentSection,
} from '@/app/lib/courseContents';

export function sectionsFromStoredContents(raw: string | null | undefined): CourseContentSection[] {
  return parseCourseContents(raw, { padTo: 3 });
}

export function storedContentsFromSections(sections: CourseContentSection[]): string {
  return serializeCourseContents(sections);
}

export default function CourseContentsEditor({
  sections,
  onChange,
}: {
  sections: CourseContentSection[];
  onChange: (sections: CourseContentSection[]) => void;
}) {
  const rows = sections.length > 0 ? sections : defaultCourseContentSections(3);

  const updateSection = (index: number, patch: Partial<CourseContentSection>) => {
    const next = rows.map((section, i) => (i === index ? { ...section, ...patch } : section));
    onChange(next);
  };

  const addPart = () => {
    onChange([
      ...rows,
      { title: `Part ${rows.length + 1}`, body: '' },
    ]);
  };

  const removePart = (index: number) => {
    if (rows.length <= 1) {
      onChange([{ title: 'Part 1', body: '' }]);
      return;
    }
    // Re-number remaining titles when they still match the default Part/Day N pattern
    const next = rows
      .filter((_, i) => i !== index)
      .map((section, i) => {
        const isDefaultTitle = /^(?:Part|Day)\s+\d+$/i.test(section.title.trim());
        return isDefaultTitle ? { ...section, title: `Part ${i + 1}` } : section;
      });
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Course Contents</h3>
          <p className="mt-1 text-sm text-slate-500">
            Organised by part (default 3). Add or remove parts as needed. The public duration badge
            still follows local/international settings separately.
          </p>
        </div>
        <button
          type="button"
          onClick={addPart}
          className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <PlusIcon className="h-4 w-4" />
          Add part
        </button>
      </div>

      <div className="space-y-4">
        <AnimatePresence initial={false}>
          {rows.map((section, index) => (
            <motion.div
              key={`part-${index}`}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <label className="text-sm font-medium text-slate-700">Part {index + 1}</label>
                  <button
                    type="button"
                    onClick={() => removePart(index)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    title="Remove part"
                  >
                    <TrashIcon className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
                <input
                  type="text"
                  value={section.title}
                  onChange={(e) => updateSection(index, { title: e.target.value })}
                  placeholder={`Part ${index + 1} title (e.g. Part ${index + 1}: Fundamentals)`}
                  className="mb-3 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <textarea
                  value={section.body}
                  onChange={(e) => updateSection(index, { body: e.target.value })}
                  rows={6}
                  placeholder="Topics and agenda for this part…"
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
