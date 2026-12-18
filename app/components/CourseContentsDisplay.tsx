'use client';

import { useMemo, useRef, useState } from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import { ChevronRightIcon } from '@heroicons/react/24/outline';
import { parseCourseContents, toPartTitle } from '@/app/lib/courseContents';
import { SwapPanel } from '@/app/components/motion/transitions';

type ContentBlock =
  | { type: 'heading'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'para'; text: string };

function parseBodyBlocks(body: string): ContentBlock[] {
  const lines = body
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd());

  const blocks: ContentBlock[] = [];
  let listBuffer: string[] = [];
  let paraBuffer: string[] = [];

  const flushList = () => {
    if (listBuffer.length > 0) {
      blocks.push({ type: 'list', items: listBuffer });
      listBuffer = [];
    }
  };
  const flushPara = () => {
    if (paraBuffer.length > 0) {
      const text = paraBuffer.join(' ').trim();
      if (text) blocks.push({ type: 'para', text });
      paraBuffer = [];
    }
  };

  const looksLikeHeading = (line: string, nextNonEmpty: string | null) => {
    if (!line || line.length > 90) return false;
    if (/^[•\-*]/.test(line)) return false;
    if (/[.!?]$/.test(line) && line.length > 50) return false;
    // Standalone short line, or a line followed by bullets / another short title
    if (!nextNonEmpty) return line.length <= 70;
    if (/^[•\-*]/.test(nextNonEmpty)) return true;
    if (line.length <= 70 && !/[.!?]$/.test(line)) return true;
    return false;
  };

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i] ?? '';
    const line = raw.trim();
    if (!line) {
      flushList();
      flushPara();
      continue;
    }

    const bullet = line.match(/^[-•*]\s+(.*)$/);
    if (bullet) {
      flushPara();
      listBuffer.push(bullet[1].trim());
      continue;
    }

    let nextNonEmpty: string | null = null;
    for (let j = i + 1; j < lines.length; j += 1) {
      const candidate = (lines[j] ?? '').trim();
      if (candidate) {
        nextNonEmpty = candidate;
        break;
      }
    }

    if (looksLikeHeading(line, nextNonEmpty)) {
      flushList();
      flushPara();
      blocks.push({ type: 'heading', text: line });
      continue;
    }

    flushList();
    paraBuffer.push(line);
  }

  flushList();
  flushPara();
  return blocks;
}

function countTopics(blocks: ContentBlock[]): number {
  return blocks.reduce((sum, block) => {
    if (block.type === 'list') return sum + block.items.length;
    if (block.type === 'heading' || block.type === 'para') return sum + 1;
    return sum;
  }, 0);
}

function PartBody({ body }: { body: string }) {
  const blocks = useMemo(() => parseBodyBlocks(body), [body]);

  if (blocks.length === 0) {
    return <p className="text-sm text-slate-500">No topics listed for this part yet.</p>;
  }

  return (
    <div className="space-y-5">
      {blocks.map((block, index) => {
        if (block.type === 'heading') {
          return (
            <div key={`h-${index}`} className="border-b border-slate-100 pb-2">
              <h5 className="text-sm font-semibold uppercase tracking-wide text-slate-800">
                {block.text}
              </h5>
            </div>
          );
        }
        if (block.type === 'list') {
          return (
            <ul key={`l-${index}`} className="grid gap-2 sm:grid-cols-2">
              {block.items.map((item, itemIndex) => (
                <li
                  key={`i-${index}-${itemIndex}`}
                  className="flex items-start gap-2.5 rounded-lg bg-slate-50/80 px-3 py-2.5 text-sm leading-relaxed text-slate-700"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={`p-${index}`} className="text-sm leading-relaxed text-slate-600">
            {block.text}
          </p>
        );
      })}
    </div>
  );
}

export default function CourseContentsDisplay({
  courseContents,
}: {
  courseContents: string | null | undefined;
}) {
  const parts = useMemo(
    () =>
      parseCourseContents(courseContents)
        .filter((section) => section.title.trim() || section.body.trim())
        .map((section, index) => {
          const blocks = parseBodyBlocks(section.body || '');
          return {
            id: `part-${index}`,
            label: toPartTitle(section.title, index),
            body: section.body || '',
            topicCount: countTopics(blocks),
          };
        }),
    [courseContents]
  );

  const [activeId, setActiveId] = useState(parts[0]?.id ?? '');
  const [direction, setDirection] = useState<-1 | 0 | 1>(0);
  const lastIndexRef = useRef(0);

  const resolvedId = parts.some((part) => part.id === activeId)
    ? activeId
    : (parts[0]?.id ?? '');
  const activePart = parts.find((part) => part.id === resolvedId) ?? parts[0];
  const activeIndex = Math.max(
    0,
    parts.findIndex((part) => part.id === (activePart?.id ?? ''))
  );
  const totalTopics = parts.reduce((sum, part) => sum + part.topicCount, 0);

  const selectPart = (partId: string, index: number) => {
    setDirection(index > lastIndexRef.current ? 1 : index < lastIndexRef.current ? -1 : 0);
    lastIndexRef.current = index;
    setActiveId(partId);
  };

  if (parts.length === 0) return null;

  return (
    <LayoutGroup id="course-contents">
      <div className="mb-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-gray-900">Course Contents</h3>
            <p className="mt-1 text-sm text-slate-500">
              {parts.length} part{parts.length === 1 ? '' : 's'} · {totalTopics} topic
              {totalTopics === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        {/* Mobile: horizontal part pills */}
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1 md:hidden">
          {parts.map((part, index) => {
            const selected = (activePart?.id ?? '') === part.id;
            return (
              <button
                key={part.id}
                type="button"
                onClick={() => selectPart(part.id, index)}
                className={`relative shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  selected ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {selected ? (
                  <motion.span
                    layoutId="course-part-pill"
                    className="absolute inset-0 rounded-full bg-blue-600 shadow-sm"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                ) : null}
                <span className="relative z-10">Part {index + 1}</span>
              </button>
            );
          })}
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="grid md:grid-cols-[minmax(12rem,15rem)_1fr] lg:grid-cols-[minmax(14rem,17rem)_1fr]">
            {/* Desktop side nav */}
            <nav
              aria-label="Course parts"
              className="hidden border-r border-slate-200 bg-slate-50/90 md:block"
            >
              <ul className="sticky top-0 space-y-1 p-2">
                {parts.map((part, index) => {
                  const selected = (activePart?.id ?? '') === part.id;
                  return (
                    <li key={part.id} className="relative">
                      {selected ? (
                        <motion.div
                          layoutId="course-part-nav"
                          className="absolute inset-0 rounded-xl bg-white shadow-sm ring-1 ring-slate-200"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        />
                      ) : null}
                      <button
                        type="button"
                        onClick={() => selectPart(part.id, index)}
                        className={`group relative z-10 flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition-colors ${
                          selected ? 'text-blue-700' : 'text-slate-700 hover:bg-white/70'
                        }`}
                      >
                        <span
                          className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                            selected
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-200 text-slate-600 group-hover:bg-slate-300'
                          }`}
                        >
                          {index + 1}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold leading-snug">
                            {part.label}
                          </span>
                          <span className="mt-0.5 block text-xs text-slate-500">
                            {part.topicCount} topic{part.topicCount === 1 ? '' : 's'}
                          </span>
                        </span>
                        <ChevronRightIcon
                          className={`mt-1 h-4 w-4 shrink-0 transition-opacity ${
                            selected ? 'opacity-100 text-blue-500' : 'opacity-0'
                          }`}
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>

            {/* Active part panel */}
            <div className="min-w-0 overflow-hidden p-5 sm:p-6 lg:p-7">
              {activePart ? (
                <SwapPanel id={activePart.id} direction={direction}>
                  <div className="mb-5 flex flex-wrap items-center gap-3 border-b border-slate-100 pb-4">
                    <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-blue-600 px-2 text-sm font-semibold text-white">
                      {activeIndex + 1}
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-lg font-semibold text-slate-900">{activePart.label}</h4>
                      <p className="text-xs text-slate-500">
                        {activePart.topicCount} topic{activePart.topicCount === 1 ? '' : 's'} in this
                        part
                      </p>
                    </div>
                  </div>
                  <PartBody body={activePart.body} />
                </SwapPanel>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </LayoutGroup>
  );
}
