'use client';

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FiSearch, FiX } from 'react-icons/fi';

export type SearchSuggestion = {
  id: string;
  title: string;
  description?: string | null;
  category?: string | null;
  duration?: string | null;
  href?: string;
};

function snippet(text: string | null | undefined, max = 88) {
  const clean = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

function highlightMatch(text: string, query: string) {
  const q = query.trim();
  if (!q) return text;
  const index = text.toLowerCase().indexOf(q.toLowerCase());
  if (index < 0) return text;
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded-sm bg-blue-100/80 px-0.5 text-blue-900">
        {text.slice(index, index + q.length)}
      </mark>
      {text.slice(index + q.length)}
    </>
  );
}

function scoreSuggestion(item: SearchSuggestion, term: string) {
  const q = term.trim().toLowerCase();
  if (!q) return 0;
  const title = item.title.toLowerCase();
  const description = (item.description || '').toLowerCase();
  if (title === q) return 100;
  if (title.startsWith(q)) return 80;
  if (title.includes(q)) return 60;
  if (description.includes(q)) return 25;
  return 0;
}

export default function AnimatedSearchInput({
  value,
  onChange,
  suggestions,
  placeholder = 'Search…',
  typingExamples,
  resultCountLabel,
  showCategory = false,
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  suggestions: SearchSuggestion[];
  placeholder?: string;
  typingExamples?: string[];
  resultCountLabel?: string;
  showCategory?: boolean;
  className?: string;
}) {
  const listId = useId();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [typedPlaceholder, setTypedPlaceholder] = useState(placeholder);

  const examples = useMemo(() => {
    const fromProps = (typingExamples || []).map((s) => s.trim()).filter(Boolean);
    if (fromProps.length > 0) return fromProps.slice(0, 4);
    return [placeholder];
  }, [typingExamples, placeholder]);

  // Quiet typewriter only when empty and not focused
  useEffect(() => {
    if (reduceMotion || value.trim() || focused) {
      setTypedPlaceholder(placeholder);
      return;
    }

    let exampleIndex = 0;
    let charIndex = 0;
    let deleting = false;
    let timer: ReturnType<typeof setTimeout>;

    const tick = () => {
      const current = examples[exampleIndex] || placeholder;
      if (!deleting) {
        charIndex += 1;
        setTypedPlaceholder(current.slice(0, charIndex));
        if (charIndex >= current.length) {
          deleting = true;
          timer = setTimeout(tick, 1600);
          return;
        }
        timer = setTimeout(tick, 48);
        return;
      }

      charIndex -= 1;
      setTypedPlaceholder(current.slice(0, Math.max(charIndex, 0)));
      if (charIndex <= 0) {
        deleting = false;
        exampleIndex = (exampleIndex + 1) % examples.length;
        timer = setTimeout(tick, 400);
        return;
      }
      timer = setTimeout(tick, 28);
    };

    timer = setTimeout(tick, 500);
    return () => clearTimeout(timer);
  }, [examples, focused, placeholder, reduceMotion, value]);

  const query = value.trim();
  const ranked = useMemo(() => {
    if (query.length < 1) return [];
    return [...suggestions]
      .map((item) => ({ item, score: scoreSuggestion(item, query) }))
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
      .slice(0, 6)
      .map((row) => row.item);
  }, [suggestions, query]);

  // Only open after the user types — never dump a popular list over the page
  const showPanel = open && focused && query.length > 0;

  useEffect(() => {
    setActiveIndex(0);
  }, [query, showPanel]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const selectSuggestion = useCallback(
    (item: SearchSuggestion) => {
      onChange(item.title);
      setOpen(false);
      inputRef.current?.blur();
      if (item.href) router.push(item.href);
    },
    [onChange, router]
  );

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!showPanel || ranked.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % ranked.length);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => (index - 1 + ranked.length) % ranked.length);
      return;
    }
    if (event.key === 'Enter') {
      const active = ranked[activeIndex];
      if (active) {
        event.preventDefault();
        selectSuggestion(active);
      }
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={`relative w-full text-left ${className}`}>
      <div
        className={`relative rounded-xl border bg-white transition-shadow ${
          focused
            ? 'border-slate-300 shadow-md shadow-slate-900/5 ring-2 ring-slate-900/5'
            : 'border-slate-200 shadow-sm'
        }`}
      >
        <FiSearch
          className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 ${
            focused ? 'text-slate-700' : 'text-slate-400'
          }`}
        />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            showPanel && ranked[activeIndex] ? `${listId}-option-${activeIndex}` : undefined
          }
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            setFocused(true);
            if (query) setOpen(true);
          }}
          onKeyDown={onKeyDown}
          placeholder={value || focused ? placeholder : typedPlaceholder}
          className="w-full rounded-xl bg-transparent py-3 pl-10 pr-10 text-sm text-foreground outline-none placeholder:text-slate-400"
        />
        <AnimatePresence>
          {value ? (
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              onClick={() => {
                onChange('');
                setOpen(false);
                inputRef.current?.focus();
              }}
              className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Clear search"
            >
              <FiX className="h-4 w-4" />
            </motion.button>
          ) : null}
        </AnimatePresence>
      </div>

      {resultCountLabel ? (
        <p className="mt-2.5 text-center text-sm text-muted-foreground">{resultCountLabel}</p>
      ) : null}

      <AnimatePresence>
        {showPanel ? (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 4 }}
            transition={{ duration: 0.14 }}
            className="absolute z-40 mt-1.5 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-900/8"
          >
            {ranked.length === 0 ? (
              <p className="px-3.5 py-3 text-sm text-slate-500">No matches for “{query}”</p>
            ) : (
              <ul id={listId} role="listbox" className="max-h-80 overflow-auto py-1">
                {ranked.map((item, index) => {
                  const active = index === activeIndex;
                  const meta = [
                    showCategory ? item.category : null,
                    item.duration?.trim() || null,
                  ].filter(Boolean);
                  const summary = snippet(item.description);
                  const rowClass = `block w-full px-3.5 py-2.5 text-left transition-colors ${
                    active ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`;
                  const label = (
                    <span className="block min-w-0">
                      <span className="block truncate text-sm font-semibold text-slate-900">
                        {highlightMatch(item.title, query)}
                      </span>
                      {meta.length > 0 ? (
                        <span className="mt-0.5 block text-[11px] font-medium uppercase tracking-wide text-slate-500">
                          {meta.join(' · ')}
                        </span>
                      ) : null}
                      {summary ? (
                        <span className="mt-1 block text-xs leading-relaxed text-slate-500 line-clamp-2">
                          {summary}
                        </span>
                      ) : null}
                    </span>
                  );

                  return (
                    <li
                      key={item.id}
                      id={`${listId}-option-${index}`}
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => setActiveIndex(index)}
                    >
                      {item.href ? (
                        <Link
                          href={item.href}
                          className={rowClass}
                          onClick={() => {
                            onChange(item.title);
                            setOpen(false);
                          }}
                        >
                          {label}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className={rowClass}
                          onClick={() => selectSuggestion(item)}
                        >
                          {label}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
