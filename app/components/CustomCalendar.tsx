'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FiArrowRight,
  FiCalendar,
  FiChevronDown,
  FiChevronLeft,
  FiChevronRight,
  FiClock,
  FiDownload,
  FiExternalLink,
  FiMapPin,
  FiPaperclip,
  FiX,
} from 'react-icons/fi';
import CourseContentsDisplay from '@/app/components/CourseContentsDisplay';
import { Badge } from '@/app/components/ui/badge';
import { Button } from '@/app/components/ui/button';
import { Card, CardContent } from '@/app/components/ui/card';

interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  duration?: string;
  start_time: string;
  end_time: string;
  location?: string;
  attachments?: Array<{
    name: string;
    url: string;
    size: number;
  }>;
  all_day: boolean;
  recurrence?: string;
  training_snapshot?: {
    training_id?: string;
    training_table?: 'technical_trainings' | 'non_technical_trainings';
    title?: string;
    description?: string;
    duration?: string;
    objectives?: string[];
    course_contents?: string;
    target_audience?: string;
    methodology?: string;
    certification?: string;
    hrdcorp_approval_no?: string;
  };
  created_time: string;
  modified_time: string;
}

interface DayData {
  date: Date;
  day: number;
  month: number;
  year: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  events: CalendarEvent[];
}

type EventTone = {
  key: string;
  dot: string;
  bar: string;
  chip: string;
  text: string;
  soft: string;
  ring: string;
};

/** Distinct programme colours (no purple wash). Assigned stably per training group. */
const PROGRAMME_TONES: Omit<EventTone, 'key'>[] = [
  {
    dot: 'bg-blue-600',
    bar: 'bg-blue-600',
    chip: 'bg-blue-50 border-blue-200 hover:bg-blue-100',
    text: 'text-blue-950',
    soft: 'bg-blue-50 border-blue-200',
    ring: 'ring-blue-200',
  },
  {
    dot: 'bg-emerald-600',
    bar: 'bg-emerald-600',
    chip: 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100',
    text: 'text-emerald-950',
    soft: 'bg-emerald-50 border-emerald-200',
    ring: 'ring-emerald-200',
  },
  {
    dot: 'bg-amber-500',
    bar: 'bg-amber-500',
    chip: 'bg-amber-50 border-amber-200 hover:bg-amber-100',
    text: 'text-amber-950',
    soft: 'bg-amber-50 border-amber-200',
    ring: 'ring-amber-200',
  },
  {
    dot: 'bg-rose-500',
    bar: 'bg-rose-500',
    chip: 'bg-rose-50 border-rose-200 hover:bg-rose-100',
    text: 'text-rose-950',
    soft: 'bg-rose-50 border-rose-200',
    ring: 'ring-rose-200',
  },
  {
    dot: 'bg-cyan-600',
    bar: 'bg-cyan-600',
    chip: 'bg-cyan-50 border-cyan-200 hover:bg-cyan-100',
    text: 'text-cyan-950',
    soft: 'bg-cyan-50 border-cyan-200',
    ring: 'ring-cyan-200',
  },
  {
    dot: 'bg-orange-500',
    bar: 'bg-orange-500',
    chip: 'bg-orange-50 border-orange-200 hover:bg-orange-100',
    text: 'text-orange-950',
    soft: 'bg-orange-50 border-orange-200',
    ring: 'ring-orange-200',
  },
  {
    dot: 'bg-teal-600',
    bar: 'bg-teal-600',
    chip: 'bg-teal-50 border-teal-200 hover:bg-teal-100',
    text: 'text-teal-950',
    soft: 'bg-teal-50 border-teal-200',
    ring: 'ring-teal-200',
  },
  {
    dot: 'bg-slate-600',
    bar: 'bg-slate-600',
    chip: 'bg-slate-100 border-slate-300 hover:bg-slate-200',
    text: 'text-slate-950',
    soft: 'bg-slate-100 border-slate-300',
    ring: 'ring-slate-300',
  },
];

function trainingKey(event: CalendarEvent) {
  return (
    event.training_snapshot?.training_id ||
    `${event.title}::${event.location || ''}`.toLowerCase()
  );
}

function buildToneMap(keys: string[]) {
  const unique = [...new Set(keys)].sort((a, b) => a.localeCompare(b));
  const map = new Map<string, EventTone>();
  unique.forEach((key, index) => {
    map.set(key, {
      key,
      ...PROGRAMME_TONES[index % PROGRAMME_TONES.length],
    });
  });
  return map;
}

function displayTitle(title: string) {
  return title.replace(/\s+/g, ' ').trim();
}

/** Section labels used when admin calendar builds a composite event description. */
const COMPOSITE_SECTION_LABELS =
  'Learning Objectives|Course Contents|Target Audience|Methodology|Certification|HRDCorp Approval No';

function normalizeOverviewProse(text: string) {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Calendar events often store a composite description (Overview + Learning Objectives + …).
 * Training pages show structured fields separately — keep only the overview prose here.
 */
function extractOverviewText(
  eventDescription?: string | null,
  snapshotDescription?: string | null
) {
  const fromSnapshot = String(snapshotDescription || '')
    .replace(/^\s*Overview\s*:\s*/i, '')
    .trim();
  if (fromSnapshot) {
    return normalizeOverviewProse(stripCompositeSections(fromSnapshot));
  }

  const raw = String(eventDescription || '').trim();
  if (!raw) return '';

  const overviewMatch = raw.match(
    new RegExp(
      `^Overview:\\s*([\\s\\S]*?)(?=\\n\\n(?:${COMPOSITE_SECTION_LABELS}):|$)`,
      'i'
    )
  );
  if (overviewMatch?.[1]) {
    return normalizeOverviewProse(overviewMatch[1]);
  }

  return normalizeOverviewProse(
    stripCompositeSections(raw.replace(/^\s*Overview\s*:\s*/i, ''))
  );
}

/** Drop labelled composite sections that are rendered separately in the modal. */
function stripCompositeSections(text: string) {
  if (!text) return '';
  const cut = text.search(
    new RegExp(`(?:^|\\n\\n)(?:${COMPOSITE_SECTION_LABELS})\\s*:`, 'i')
  );
  if (cut === -1) return text.trim();
  return text.slice(0, cut).trim();
}

function isSameDate(date1: Date, date2: Date) {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
}

function spanDays(start: Date, end: Date) {
  return Math.max(
    1,
    Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1
  );
}

function startOfDay(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

type WeekSegment = {
  event: CalendarEvent;
  startCol: number;
  endCol: number;
  lane: number;
  continuesBefore: boolean;
  continuesAfter: boolean;
};

/** Build continuous bars for one week row (Sun–Sat), packed into non-overlapping lanes. */
function buildWeekSegments(weekDays: DayData[], allEvents: CalendarEvent[]): WeekSegment[] {
  if (weekDays.length < 7) return [];
  const weekStart = startOfDay(weekDays[0].date);
  const weekEnd = startOfDay(weekDays[6].date);
  const dayMs = 24 * 60 * 60 * 1000;

  const raw: Array<Omit<WeekSegment, 'lane'>> = [];

  for (const event of allEvents) {
    const eventStart = startOfDay(new Date(event.start_time));
    const eventEnd = startOfDay(new Date(event.end_time));
    if (eventEnd < weekStart || eventStart > weekEnd) continue;

    const clippedStart = eventStart < weekStart ? weekStart : eventStart;
    const clippedEnd = eventEnd > weekEnd ? weekEnd : eventEnd;
    const startCol = Math.max(
      0,
      Math.min(6, Math.round((clippedStart.getTime() - weekStart.getTime()) / dayMs))
    );
    const endCol = Math.max(
      0,
      Math.min(6, Math.round((clippedEnd.getTime() - weekStart.getTime()) / dayMs))
    );

    raw.push({
      event,
      startCol,
      endCol: Math.max(startCol, endCol),
      continuesBefore: eventStart < weekStart,
      continuesAfter: eventEnd > weekEnd,
    });
  }

  raw.sort(
    (a, b) =>
      a.startCol - b.startCol ||
      b.endCol - b.startCol - (a.endCol - a.startCol) ||
      a.event.title.localeCompare(b.event.title)
  );

  const laneEnds: number[] = [];
  const segments: WeekSegment[] = [];

  for (const segment of raw) {
    let lane = laneEnds.findIndex((endCol) => endCol < segment.startCol);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(segment.endCol);
    } else {
      laneEnds[lane] = segment.endCol;
    }
    segments.push({ ...segment, lane });
  }

  return segments;
}

export default function CustomCalendar() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [monthDirection, setMonthDirection] = useState<-1 | 0 | 1>(0);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [brochurePreviewError, setBrochurePreviewError] = useState(false);
  const [showBrochurePreview, setShowBrochurePreview] = useState(false);
  const [curriculumOpen, setCurriculumOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dayModal, setDayModal] = useState<{ date: Date; events: CalendarEvent[] } | null>(null);
  const [highlightEventId, setHighlightEventId] = useState<string | null>(null);
  const calendarBoardRef = useRef<HTMLDivElement>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  useEffect(() => {
    fetchEvents();
  }, [currentDate]);

  useEffect(() => {
    setBrochurePreviewError(false);
    setShowBrochurePreview(false);
    setCurriculumOpen(false);
  }, [selectedEvent?.id]);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/calendar-events?all=true', { cache: 'no-store' });
      if (!response.ok) throw new Error('Failed to fetch events');
      const data = await response.json();
      // Only use real events from API, never show sample/demo events
      setEvents(data.events && data.events.length > 0 ? data.events : []);
      setError(null);
    } catch {
      setError('Failed to load calendar events');
      setEvents([]);
    } finally {
      setLoading(false);
    }
  };

  const getDaysInMonth = (date: Date): DayData[] => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - firstDay.getDay());

    const days: DayData[] = [];
    const today = new Date();
    const dayEventMap: { [dayIndex: number]: CalendarEvent[] } = {};

    events.forEach((event) => {
      const start = new Date(event.start_time);
      const end = new Date(event.end_time);
      const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
      const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());

      for (let i = 0; i < 42; i++) {
        const gridDate = new Date(startDate);
        gridDate.setDate(startDate.getDate() + i);
        const gridDay = new Date(gridDate.getFullYear(), gridDate.getMonth(), gridDate.getDate());
        if (gridDay >= startDay && gridDay <= endDay) {
          if (!dayEventMap[i]) dayEventMap[i] = [];
          dayEventMap[i].push(event);
        }
      }
    });

    for (let i = 0; i < 42; i++) {
      const cellDate = new Date(startDate);
      cellDate.setDate(startDate.getDate() + i);
      days.push({
        date: cellDate,
        day: cellDate.getDate(),
        month: cellDate.getMonth(),
        year: cellDate.getFullYear(),
        isCurrentMonth: cellDate.getMonth() === month,
        isToday: cellDate.toDateString() === today.toDateString(),
        events: dayEventMap[i] || [],
      });
    }

    return days;
  };

  const formatTime = (dateString: string) =>
    new Date(dateString).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

  const formatDate = (dateString: string) => new Date(dateString).toLocaleDateString('en-GB');

  const nextMonth = () => {
    setMonthDirection(1);
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const prevMonth = () => {
    setMonthDirection(-1);
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const goToToday = () => {
    setMonthDirection(0);
    setCurrentDate(new Date());
    scrollToCalendar();
  };

  const scrollToCalendar = () => {
    // Defer so month state can paint before scrolling into view
    window.setTimeout(() => {
      calendarBoardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const flashEvent = (eventId: string) => {
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    setHighlightEventId(eventId);
    highlightTimerRef.current = setTimeout(() => setHighlightEventId(null), 2800);
  };

  /** Jump month, scroll board into view, flash bar, optionally open details after highlight lands. */
  const jumpToEvent = (event: CalendarEvent, options?: { open?: boolean }) => {
    const eventDate = new Date(event.start_time);
    setMonthDirection(0);
    setCurrentDate(new Date(eventDate.getFullYear(), eventDate.getMonth(), 1));
    flashEvent(event.id);
    scrollToCalendar();
    if (options?.open) {
      // Give the scroll + highlight a beat so the user sees where the session sits
      window.setTimeout(() => setSelectedEvent(event), 700);
    }
  };

  const jumpToDate = (dateValue: string, eventId?: string) => {
    const eventDate = new Date(dateValue);
    setMonthDirection(0);
    setCurrentDate(new Date(eventDate.getFullYear(), eventDate.getMonth(), 1));
    if (eventId) flashEvent(eventId);
    scrollToCalendar();
  };

  const shortDuration = (event: CalendarEvent) => {
    const daysCount = spanDays(new Date(event.start_time), new Date(event.end_time));
    return daysCount > 1 ? `${daysCount}d` : '1d';
  };

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const days = getDaysInMonth(currentDate);
  const weeks = useMemo(() => {
    const rows: DayData[][] = [];
    for (let index = 0; index < days.length; index += 7) {
      const week = days.slice(index, index + 7);
      // Drop leading/trailing weeks that sit fully outside the visible month
      if (week.some((day) => day.isCurrentMonth)) rows.push(week);
    }
    return rows;
  }, [days]);

  const toneMap = useMemo(
    () => buildToneMap(events.map((event) => trainingKey(event))),
    [events]
  );

  const getTone = (event: CalendarEvent) =>
    toneMap.get(trainingKey(event)) || { key: 'default', ...PROGRAMME_TONES[0] };

  const groupedTrainings = useMemo(() => {
    const grouped = new Map<
      string,
      {
        key: string;
        title: string;
        dates: Array<{ id: string; start_time: string; end_time: string }>;
        location?: string;
      }
    >();

    const sorted = [...events].sort(
      (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
    );

    for (const event of sorted) {
      const key = trainingKey(event);
      const existing = grouped.get(key);
      if (existing) {
        existing.dates.push({
          id: event.id,
          start_time: event.start_time,
          end_time: event.end_time,
        });
        continue;
      }
      grouped.set(key, {
        key,
        title: event.title,
        dates: [{ id: event.id, start_time: event.start_time, end_time: event.end_time }],
        location: event.location,
      });
    }

    return Array.from(grouped.values());
  }, [events]);

  const monthAgenda = useMemo(() => {
    const month = currentDate.getMonth();
    const year = currentDate.getFullYear();
    return [...events]
      .filter((event) => {
        const start = new Date(event.start_time);
        const end = new Date(event.end_time);
        // overlaps current month
        const monthStart = new Date(year, month, 1);
        const monthEnd = new Date(year, month + 1, 0, 23, 59, 59);
        return start <= monthEnd && end >= monthStart;
      })
      .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());
  }, [events, currentDate]);

  if (error) {
    return (
      <Card className="border-rose-200 bg-rose-50/60 shadow-sm">
        <CardContent className="py-10 text-center">
          <FiCalendar className="mx-auto mb-3 h-10 w-10 text-rose-500" />
          <h3 className="text-lg font-semibold text-rose-900">Calendar unavailable</h3>
          <p className="mt-1 text-sm text-rose-700">{error}</p>
          <Button className="mt-5" variant="outline" onClick={fetchEvents}>
            Try again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const durationLabel = (event: CalendarEvent) => {
    const explicit = (event.duration || event.training_snapshot?.duration || '').trim();
    if (explicit) return explicit;
    const daysCount = spanDays(new Date(event.start_time), new Date(event.end_time));
    return daysCount > 1 ? `${daysCount} days` : '1 day';
  };

  return (
    <div className="relative mx-auto w-full max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">
          {groupedTrainings.length} programme{groupedTrainings.length === 1 ? '' : 's'}
        </Badge>
        <Badge variant="outline">
          {events.length} session{events.length === 1 ? '' : 's'}
        </Badge>
        <Badge variant="outline">
          {monthAgenda.length} this month
        </Badge>
      </div>

      {/* Colour legend — tap jumps to first session */}
      {groupedTrainings.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {groupedTrainings.map((group) => {
            const tone = toneMap.get(group.key) || { ...PROGRAMME_TONES[0], key: group.key };
            const first = group.dates[0];
            return (
              <button
                key={`legend-${group.key}`}
                type="button"
                onClick={() => {
                  if (!first) return;
                  const match = events.find((event) => event.id === first.id);
                  if (match) jumpToEvent(match);
                  else jumpToDate(first.start_time, first.id);
                }}
                className={`inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-left text-xs font-medium transition-transform hover:-translate-y-0.5 ${tone.soft} ${tone.text}`}
                title={`Jump to ${group.title}`}
              >
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${tone.dot}`} />
                <span className="truncate">{displayTitle(group.title)}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      <Card
        ref={calendarBoardRef}
        className="scroll-mt-28 overflow-hidden border-border/70 shadow-sm hover:translate-y-0 hover:shadow-sm"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border/60 bg-gradient-to-b from-slate-50 to-white px-3 py-3 md:px-5">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={prevMonth}
            aria-label="Previous month"
            className="rounded-xl"
          >
            <FiChevronLeft className="h-4 w-4" />
          </Button>
          <div className="text-center">
            <h2 className="text-lg font-semibold text-foreground md:text-xl">
              {months[currentDate.getMonth()]} {currentDate.getFullYear()}
            </h2>
            <button
              type="button"
              onClick={goToToday}
              className="mt-0.5 text-xs font-medium text-blue-700 hover:underline"
            >
              Jump to today
            </button>
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={nextMonth}
            aria-label="Next month"
            className="rounded-xl"
          >
            <FiChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Mobile: compact month grid + session list */}
        <div className="md:hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/90">
            {daysOfWeek.map((day) => (
              <div
                key={`m-dow-${day}`}
                className="px-0.5 py-2 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-500"
              >
                {day.slice(0, 1)}
              </div>
            ))}
          </div>
          <div className="border-b border-slate-200">
            {weeks.map((weekDays, weekIndex) => (
              <div key={`m-week-${weekIndex}`} className="grid grid-cols-7">
                {weekDays.map((day) => {
                  const dayTones = day.isCurrentMonth
                    ? day.events.slice(0, 3).map((event) => getTone(event))
                    : [];
                  const hasHighlight = day.events.some((event) => event.id === highlightEventId);
                  return (
                    <button
                      key={`m-day-${day.date.toISOString()}`}
                      type="button"
                      onClick={() => {
                        if (day.events.length === 1) {
                          jumpToEvent(day.events[0], { open: true });
                        } else if (day.events.length > 1) {
                          setDayModal({ date: day.date, events: day.events });
                          scrollToCalendar();
                        }
                      }}
                      className={`relative flex min-h-[3.35rem] flex-col items-center gap-1 border-r border-b border-slate-100 px-0.5 py-1.5 last:border-r-0 ${
                        !day.isCurrentMonth
                          ? 'bg-slate-50/80 text-slate-400'
                          : 'bg-white text-slate-800'
                      } ${day.isToday ? 'bg-blue-50/70' : ''} ${
                        hasHighlight ? 'ring-2 ring-inset ring-blue-300' : ''
                      }`}
                    >
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${
                          day.isToday ? 'bg-blue-600 text-white' : ''
                        }`}
                      >
                        {day.day}
                      </span>
                      {dayTones.length > 0 ? (
                        <span className="flex items-center justify-center gap-0.5">
                          {dayTones.map((tone, index) => (
                            <span
                              key={`${day.date.toISOString()}-dot-${index}`}
                              className={`h-1.5 w-1.5 rounded-full ${tone.dot}`}
                            />
                          ))}
                        </span>
                      ) : (
                        <span className="h-1.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {monthAgenda.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {monthAgenda.map((event) => {
                const tone = getTone(event);
                const start = new Date(event.start_time);
                const end = new Date(event.end_time);
                const multi = !isSameDate(start, end);
                const active = highlightEventId === event.id;
                return (
                  <li key={`mobile-${event.id}`}>
                    <button
                      type="button"
                      onClick={() => jumpToEvent(event, { open: true })}
                      className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                        active ? 'bg-blue-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${tone.dot}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold leading-snug text-slate-900">
                          {displayTitle(event.title)}
                        </span>
                        <span className="mt-1 block text-xs text-slate-500">
                          {multi
                            ? `${formatDate(event.start_time)} → ${formatDate(event.end_time)}`
                            : formatDate(event.start_time)}
                          {event.location ? ` · ${event.location}` : ''}
                          {` · ${durationLabel(event)}`}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              No sessions in {months[currentDate.getMonth()]}.
            </p>
          )}
        </div>

        {/* Desktop / tablet: week grid with continuous bars */}
        <div className="hidden md:block">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/90">
            {daysOfWeek.map((day) => (
              <div
                key={day}
                className="px-1 py-3 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-500 md:text-xs"
              >
                {day}
              </div>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${currentDate.getFullYear()}-${currentDate.getMonth()}`}
              initial={{ opacity: 0, x: monthDirection * 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: monthDirection * -10 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="divide-y divide-slate-200"
            >
              {weeks.map((weekDays, weekIndex) => {
                const segments = buildWeekSegments(weekDays, events);
                const laneCount = segments.reduce(
                  (max, segment) => Math.max(max, segment.lane + 1),
                  0
                );
                const visibleLanes = Math.min(laneCount, 3);
                const hasOverflow = laneCount > visibleLanes;
                const dayHeaderH = 44;
                const laneH = 34;
                const barsTop = dayHeaderH;
                const contentH =
                  Math.max(visibleLanes, 1) * laneH + (hasOverflow ? 28 : 22);
                // Taller weeks so the board reads as a calendar, not a flat strip
                const weekHeight = Math.max(152, barsTop + contentH);

                return (
                  <div
                    key={`week-${weekIndex}`}
                    className="relative"
                    style={{ minHeight: weekHeight }}
                  >
                    <div className="grid h-full grid-cols-7">
                      {weekDays.map((day) => (
                        <div
                          key={day.date.toISOString()}
                          className={`relative cursor-pointer border-r border-slate-100 last:border-r-0 ${
                            !day.isCurrentMonth ? 'bg-slate-50/80' : 'bg-white'
                          } ${day.isToday ? 'bg-blue-50/60' : ''}`}
                          style={{ minHeight: weekHeight }}
                          onClick={() => {
                            if (day.events.length > 0) {
                              setDayModal({ date: day.date, events: day.events });
                            }
                          }}
                        >
                          <div className="flex items-center justify-between px-2.5 pt-2.5">
                            <span
                              className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full text-sm font-semibold ${
                                day.isToday
                                  ? 'bg-blue-600 text-white'
                                  : !day.isCurrentMonth
                                    ? 'text-slate-400'
                                    : 'text-slate-800'
                              }`}
                            >
                              {day.day}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div
                      className="pointer-events-none absolute inset-x-0"
                      style={{ top: barsTop, height: contentH }}
                    >
                      {segments
                        .filter((segment) => segment.lane < visibleLanes)
                        .map((segment) => {
                          const tone = getTone(segment.event);
                          const label = displayTitle(segment.event.title);
                          const span = segment.endCol - segment.startCol + 1;
                          const showLabel = !segment.continuesBefore;
                          const highlighted = highlightEventId === segment.event.id;
                          const radius = segment.continuesBefore
                            ? segment.continuesAfter
                              ? '0'
                              : '0 10px 10px 0'
                            : segment.continuesAfter
                              ? '10px 0 0 10px'
                              : '10px';

                          return (
                            <button
                              key={`${segment.event.id}-w${weekIndex}-l${segment.lane}`}
                              type="button"
                              title={label}
                              className={`pointer-events-auto absolute overflow-hidden border text-left shadow-sm transition-all ${tone.chip} ${
                                highlighted
                                  ? `z-10 ring-2 ring-offset-1 ${tone.ring} scale-[1.02]`
                                  : ''
                              }`}
                              style={{
                                left: `calc(${(segment.startCol / 7) * 100}% + 5px)`,
                                width: `calc(${(span / 7) * 100}% - 10px)`,
                                top: segment.lane * laneH,
                                height: laneH - 6,
                                borderRadius: radius,
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedEvent(segment.event);
                              }}
                            >
                              <span className={`absolute inset-y-0 left-0 w-1.5 ${tone.bar}`} />
                              {showLabel ? (
                                <span
                                  className={`block truncate py-1.5 pl-3 pr-2 text-xs font-semibold leading-none ${tone.text}`}
                                >
                                  {label}
                                  <span className="font-medium opacity-70">
                                    {' '}
                                    · {shortDuration(segment.event)}
                                  </span>
                                </span>
                              ) : (
                                <span className="sr-only">{label}</span>
                              )}
                            </button>
                          );
                        })}

                      {hasOverflow
                        ? weekDays.map((day, dayCol) => {
                            const hiddenCount = segments.filter(
                              (segment) =>
                                segment.lane >= visibleLanes &&
                                dayCol >= segment.startCol &&
                                dayCol <= segment.endCol
                            ).length;
                            if (hiddenCount === 0) return null;
                            return (
                              <button
                                key={`more-${weekIndex}-${dayCol}`}
                                type="button"
                                className="pointer-events-auto absolute rounded-md bg-slate-100 px-1.5 text-[10px] font-medium text-slate-600 hover:bg-slate-200"
                                style={{
                                  left: `calc(${(dayCol / 7) * 100}% + 5px)`,
                                  width: `calc(${100 / 7}% - 10px)`,
                                  top: visibleLanes * laneH,
                                  height: 20,
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDayModal({ date: day.date, events: day.events });
                                }}
                              >
                                +{hiddenCount} more
                              </button>
                            );
                          })
                        : null}
                    </div>
                  </div>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </div>

        {!loading && !error && events.length === 0 ? (
          <div className="border-t border-slate-200 bg-slate-50/80 px-6 py-10 text-center">
            <FiCalendar className="mx-auto mb-3 h-10 w-10 text-slate-400" />
            <h3 className="text-lg font-semibold text-foreground">No upcoming public sessions</h3>
            <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
              There are currently no public training sessions scheduled. Contact us for private or
              on-demand programmes.
            </p>
            <Button asChild className="mt-5">
              <Link href="/contact">Contact us</Link>
            </Button>
          </div>
        ) : null}
      </Card>

      {/* Full-name agenda for the visible month — solves cutoff issue */}
      <Card className="hidden border-border/70 shadow-sm hover:translate-y-0 hover:shadow-sm md:block">
        <CardContent className="p-4 md:p-5">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-foreground">
                {months[currentDate.getMonth()]} agenda
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Tap a session to jump the calendar and open details.
              </p>
            </div>
          </div>

          {monthAgenda.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {monthAgenda.map((event) => {
                const tone = getTone(event);
                const start = new Date(event.start_time);
                const end = new Date(event.end_time);
                const multi = !isSameDate(start, end);
                const active = highlightEventId === event.id;
                return (
                  <li key={event.id}>
                    <button
                      type="button"
                      onClick={() => jumpToEvent(event, { open: true })}
                      className={`flex w-full items-start gap-3 rounded-lg py-3 text-left transition-colors ${
                        active ? 'bg-blue-50' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${tone.dot}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold leading-snug text-slate-900">
                          {displayTitle(event.title)}
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                          <span>
                            {multi
                              ? `${formatDate(event.start_time)} → ${formatDate(event.end_time)}`
                              : formatDate(event.start_time)}
                          </span>
                          {event.location ? <span>{event.location}</span> : null}
                          <span>{durationLabel(event)}</span>
                        </span>
                      </span>
                      <span
                        className={`mt-0.5 hidden shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide sm:inline ${tone.soft} ${tone.text}`}
                      >
                        View
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="py-6 text-sm text-muted-foreground">
              No sessions fall in {months[currentDate.getMonth()]} {currentDate.getFullYear()}.
            </p>
          )}
        </CardContent>
      </Card>

      {/* All programmes with colour-coded dates */}
      {groupedTrainings.length > 0 ? (
        <Card className="border-border/70 shadow-sm hover:translate-y-0 hover:shadow-sm">
          <CardContent className="p-4 md:p-5">
            <h3 className="text-base font-semibold text-foreground">All programmes</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Tap a date to jump the calendar to that session.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {groupedTrainings.map((group) => {
                const tone = toneMap.get(group.key) || { ...PROGRAMME_TONES[0], key: group.key };
                return (
                  <div
                    key={`group-${group.key}`}
                    className={`rounded-xl border p-3 ${tone.soft}`}
                  >
                    <div className="mb-2 flex items-start gap-2">
                      <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${tone.dot}`} />
                      <p className={`text-sm font-semibold leading-snug ${tone.text}`}>
                        {displayTitle(group.title)}
                      </p>
                    </div>
                    <p className="mb-2 text-[11px] text-slate-600">
                      {group.dates.length} session{group.dates.length > 1 ? 's' : ''}
                      {group.location ? ` · ${group.location}` : ''}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {group.dates.map((dateItem) => (
                        <button
                          key={dateItem.id}
                          type="button"
                          onClick={() => jumpToDate(dateItem.start_time, dateItem.id)}
                          className="rounded-full border border-white/80 bg-white/90 px-2.5 py-1 text-[11px] font-medium text-slate-700 shadow-sm hover:bg-white"
                        >
                          {new Date(dateItem.start_time).toLocaleDateString('en-GB')}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Day events modal */}
      <AnimatePresence>
        {dayModal ? (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={() => setDayModal(null)}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="absolute inset-0 bg-black/35"
              aria-hidden
            />
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="relative z-10 w-full max-w-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <Card className="max-h-[80vh] overflow-y-auto border-border/70 shadow-xl hover:translate-y-0 hover:shadow-xl">
                <CardContent className="p-5 md:p-6">
                  <div className="mb-5 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        {dayModal.events.length} event{dayModal.events.length === 1 ? '' : 's'}
                      </p>
                      <h3 className="mt-1 text-xl font-semibold text-foreground">
                        {dayModal.date.toLocaleDateString('en-GB', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </h3>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setDayModal(null)}
                      aria-label="Close"
                    >
                      <FiX className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="space-y-3">
                    {dayModal.events.map((event) => {
                      const tone = getTone(event);
                      return (
                        <button
                          key={event.id}
                          type="button"
                          className={`w-full rounded-xl border p-4 text-left transition-colors ${tone.chip}`}
                          onClick={() => {
                            setSelectedEvent(event);
                            setDayModal(null);
                          }}
                        >
                          <div className="flex items-start gap-2">
                            <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${tone.dot}`} />
                            <div className="min-w-0">
                              <h4 className={`font-semibold ${tone.text}`}>
                                {displayTitle(event.title)}
                              </h4>
                              <div className="mt-2 space-y-1.5 text-sm text-slate-600">
                                <div className="flex items-start gap-2">
                                  <FiCalendar className="mt-0.5 h-4 w-4 shrink-0" />
                                  <span>
                                    {isSameDate(
                                      new Date(event.start_time),
                                      new Date(event.end_time)
                                    )
                                      ? formatDate(event.start_time)
                                      : `${formatDate(event.start_time)} → ${formatDate(event.end_time)}`}
                                  </span>
                                </div>
                                {event.location ? (
                                  <div className="flex items-center gap-2">
                                    <FiMapPin className="h-4 w-4 shrink-0" />
                                    <span>{event.location}</span>
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      {/* Event detail modal */}
      <AnimatePresence>
        {selectedEvent ? (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
            onClick={() => setSelectedEvent(null)}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="absolute inset-0 bg-black/35"
              aria-hidden
            />
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="relative z-10 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-labelledby="event-detail-title"
            >
              {(() => {
                const tone = getTone(selectedEvent);
                const snapshot = selectedEvent.training_snapshot;
                const objectives = snapshot?.objectives?.filter(Boolean) ?? [];
                const overviewText = extractOverviewText(
                  selectedEvent.description,
                  snapshot?.description
                );
                const dateLabel = isSameDate(
                  new Date(selectedEvent.start_time),
                  new Date(selectedEvent.end_time)
                )
                  ? formatDate(selectedEvent.start_time)
                  : `${formatDate(selectedEvent.start_time)} – ${formatDate(selectedEvent.end_time)}`;
                const enquireHref = `/contact?training=${encodeURIComponent(
                  displayTitle(selectedEvent.title)
                )}&date=${encodeURIComponent(dateLabel)}`;
                const brochure = selectedEvent.attachments?.[0];

                return (
                  <>
                    <div className="shrink-0 border-b border-slate-200 px-4 py-2.5 sm:px-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="mb-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                            <span className={`h-2 w-2 rounded-full ${tone.dot}`} />
                            <span>Public session</span>
                            <span aria-hidden>·</span>
                            <span>{durationLabel(selectedEvent)}</span>
                          </div>
                          <h3
                            id="event-detail-title"
                            className="text-base font-bold tracking-tight text-foreground sm:text-lg"
                          >
                            {displayTitle(selectedEvent.title)}
                          </h3>
                          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-slate-600">
                            <span className="inline-flex items-center gap-1.5">
                              <FiCalendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                              {dateLabel}
                            </span>
                            {!selectedEvent.all_day ? (
                              <span className="inline-flex items-center gap-1.5">
                                <FiClock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                {formatTime(selectedEvent.start_time)} –{' '}
                                {formatTime(selectedEvent.end_time)}
                              </span>
                            ) : null}
                            {selectedEvent.location ? (
                              <span className="inline-flex items-center gap-1.5">
                                <FiMapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                {selectedEvent.location}
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedEvent(null)}
                          aria-label="Close"
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                        >
                          <FiX className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="min-h-0 overflow-y-auto px-4 py-3 sm:px-4">
                      <div className="grid gap-3 md:grid-cols-[1fr_200px]">
                        <div className="min-w-0 space-y-2.5">
                          {overviewText ? (
                            <div>
                              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                Overview
                              </h4>
                              <p className="mt-1 text-sm leading-snug text-slate-700">
                                {overviewText}
                              </p>
                            </div>
                          ) : null}

                          {objectives.length > 0 ? (
                            <div>
                              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                Learning objectives
                              </h4>
                              <ul className="mt-1 grid gap-1 sm:grid-cols-2">
                                {objectives.map((objective, objectiveIndex) => (
                                  <li
                                    key={`${selectedEvent.id}-objective-${objectiveIndex}`}
                                    className="flex gap-2 text-sm leading-snug text-slate-700"
                                  >
                                    <span
                                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`}
                                    />
                                    <span>{objective}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ) : null}

                          {(snapshot?.target_audience ||
                            snapshot?.methodology ||
                            snapshot?.certification ||
                            snapshot?.hrdcorp_approval_no) && (
                            <div className="grid gap-2 border-t border-slate-100 pt-2.5 sm:grid-cols-2">
                              {snapshot?.target_audience ? (
                                <div>
                                  <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    Audience
                                  </h5>
                                  <p className="mt-0.5 text-sm leading-snug text-slate-700">
                                    {snapshot.target_audience}
                                  </p>
                                </div>
                              ) : null}
                              {snapshot?.methodology ? (
                                <div>
                                  <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    Methodology
                                  </h5>
                                  <p className="mt-0.5 text-sm leading-snug text-slate-700">
                                    {snapshot.methodology}
                                  </p>
                                </div>
                              ) : null}
                              {snapshot?.certification ? (
                                <div>
                                  <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    Certification
                                  </h5>
                                  <p className="mt-0.5 text-sm leading-snug text-slate-700">
                                    {snapshot.certification}
                                  </p>
                                </div>
                              ) : null}
                              {snapshot?.hrdcorp_approval_no ? (
                                <div>
                                  <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    HRDCorp
                                  </h5>
                                  <p className="mt-0.5 text-sm leading-snug text-slate-700">
                                    {snapshot.hrdcorp_approval_no}
                                  </p>
                                </div>
                              ) : null}
                            </div>
                          )}

                          {snapshot?.course_contents ? (
                            <div className="border-t border-slate-100 pt-2.5">
                              <button
                                type="button"
                                onClick={() => setCurriculumOpen((open) => !open)}
                                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-blue-700"
                              >
                                Course curriculum
                                <FiChevronDown
                                  className={`h-3.5 w-3.5 transition-transform ${
                                    curriculumOpen ? 'rotate-180' : ''
                                  }`}
                                />
                              </button>
                              {curriculumOpen ? (
                                <div className="mt-1.5">
                                  <CourseContentsDisplay
                                    courseContents={snapshot.course_contents}
                                  />
                                </div>
                              ) : null}
                            </div>
                          ) : null}
                        </div>

                        <aside className="space-y-2 md:border-l md:border-slate-100 md:pl-4">
                          <Button asChild className="w-full">
                            <Link href={enquireHref}>
                              Enquire now
                              <FiArrowRight className="ml-2 h-4 w-4" />
                            </Link>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            className="w-full"
                            onClick={() => setSelectedEvent(null)}
                          >
                            Back to calendar
                          </Button>

                          <div className="rounded-lg border border-slate-200 p-2.5">
                            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                              <FiPaperclip className="h-3.5 w-3.5" />
                              Brochure
                            </p>
                            {brochure ? (
                              <div className="space-y-2">
                                <p className="line-clamp-2 text-sm font-medium text-slate-900">
                                  {brochure.name}
                                </p>
                                <div className="flex flex-col gap-1.5">
                                  <Button asChild size="sm" variant="outline" className="w-full">
                                    <a
                                      href={brochure.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      <FiExternalLink className="mr-1.5 h-3.5 w-3.5" />
                                      Open PDF
                                    </a>
                                  </Button>
                                  <Button asChild size="sm" variant="ghost" className="w-full">
                                    <a href={brochure.url} download={brochure.name}>
                                      <FiDownload className="mr-1.5 h-3.5 w-3.5" />
                                      Download
                                    </a>
                                  </Button>
                                  <button
                                    type="button"
                                    onClick={() => setShowBrochurePreview((open) => !open)}
                                    className="text-left text-xs font-medium text-blue-700 hover:underline"
                                  >
                                    {showBrochurePreview ? 'Hide preview' : 'Preview'}
                                  </button>
                                </div>
                                {showBrochurePreview ? (
                                  brochurePreviewError ? (
                                    <p className="text-xs text-amber-700">
                                      Preview unavailable — open the PDF instead.
                                    </p>
                                  ) : (
                                    <iframe
                                      src={brochure.url}
                                      title={brochure.name}
                                      className="mt-1 h-40 w-full rounded border border-slate-200"
                                      onError={() => setBrochurePreviewError(true)}
                                    />
                                  )
                                ) : null}
                              </div>
                            ) : (
                              <p className="text-xs text-slate-500">No brochure attached.</p>
                            )}
                          </div>
                        </aside>
                      </div>
                    </div>
                  </>
                );
              })()}
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      {loading ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-white/75">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
            <p className="text-sm text-muted-foreground">Loading calendar events…</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
