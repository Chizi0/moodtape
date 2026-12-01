/**
 * Calendar helpers: local-date keys, month grids, and grouping entries by day.
 * All dates are the viewer's local time, so an entry written at 11pm lands on that day.
 */
import type { JournalEntry } from "./entries";
import { moodLabel, normalizeMood, type Mood, type MoodLabel } from "./mood";

/** "2026-11-30" for the local calendar day of `date`. */
export function dayKey(date: Date | string): string {
  const d = new Date(date);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Local Date at midnight for a "YYYY-MM-DD" key, or null if invalid. */
export function parseDayKey(key: string | null | undefined): Date | null {
  const m = key?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return dayKey(d) === key ? d : null;
}

export interface Month {
  year: number;
  /** 0 = January. */
  month: number;
}

export function monthOf(date: Date): Month {
  return { year: date.getFullYear(), month: date.getMonth() };
}

/** "2026-11" */
export function monthKey({ year, month }: Month): string {
  return `${year}-${pad(month + 1)}`;
}

export function parseMonthKey(key: string | null | undefined): Month | null {
  const m = key?.match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  const month = Number(m[2]) - 1;
  return month >= 0 && month <= 11 ? { year: Number(m[1]), month } : null;
}

export function addMonths({ year, month }: Month, delta: number): Month {
  const d = new Date(year, month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export interface DayCell {
  key: string;
  date: Date;
  inMonth: boolean;
}

/**
 * The weeks to show for a month, padded with days from the neighbouring months.
 * `firstDayOfWeek`: 0 = Sunday … 6 = Saturday.
 */
export function monthGrid({ year, month }: Month, firstDayOfWeek = 0): DayCell[][] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() - firstDayOfWeek + 7) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weeks = Math.ceil((lead + daysInMonth) / 7);

  const grid: DayCell[][] = [];
  for (let w = 0; w < weeks; w++) {
    const week: DayCell[] = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(year, month, 1 - lead + w * 7 + d);
      week.push({ key: dayKey(date), date, inMonth: date.getMonth() === month });
    }
    grid.push(week);
  }
  return grid;
}

/** Day names in display order, e.g. ["Sun", "Mon", …] for the given locale. */
export function weekdayNames(firstDayOfWeek = 0, locale?: string, style: "short" | "narrow" = "short"): string[] {
  const format = new Intl.DateTimeFormat(locale, { weekday: style });
  // 2026-11-01 is a Sunday.
  return Array.from({ length: 7 }, (_, i) => format.format(new Date(2026, 10, 1 + ((firstDayOfWeek + i) % 7))));
}

/** The locale's first day of the week (0 = Sunday), where the browser knows it. */
export function localeFirstDayOfWeek(locale?: string): number {
  try {
    const loc = new Intl.Locale(locale ?? Intl.DateTimeFormat().resolvedOptions().locale) as Intl.Locale & {
      weekInfo?: { firstDay: number };
      getWeekInfo?: () => { firstDay: number };
    };
    const info = loc.getWeekInfo?.() ?? loc.weekInfo;
    if (info) return info.firstDay % 7; // Intl uses 1 = Monday … 7 = Sunday
  } catch {
    // Older browsers: fall through.
  }
  return 0;
}

/** Entries grouped by local day, each day's entries newest first. */
export function entriesByDay(entries: readonly JournalEntry[]): Map<string, JournalEntry[]> {
  const days = new Map<string, JournalEntry[]>();
  for (const entry of entries) {
    const key = dayKey(entry.createdAt);
    const list = days.get(key);
    if (list) list.push(entry);
    else days.set(key, [entry]);
  }
  for (const list of days.values()) list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return days;
}

/**
 * The day's overall mood: the average of every check-in that day, or null if none.
 * Two sad check-ins and one excited one average out to a low day; one sad and one
 * excited land in the middle.
 */
export function dayMood(dayEntries: readonly JournalEntry[] | undefined): (Mood & { checkIns: number }) | null {
  const moods = (dayEntries ?? []).flatMap((e) => (e.checkIn ? [e.checkIn.mood] : []));
  if (!moods.length) return null;
  const avg = normalizeMood({
    valence: moods.reduce((sum, m) => sum + m.valence, 0) / moods.length,
    energy: moods.reduce((sum, m) => sum + m.energy, 0) / moods.length,
  });
  return { ...avg, checkIns: moods.length };
}

/** The day's sticker: the label of its averaged mood, or null if nothing was checked in. */
export function daySticker(dayEntries: readonly JournalEntry[] | undefined): MoodLabel | null {
  const mood = dayMood(dayEntries);
  return mood ? moodLabel(mood) : null;
}

/** How many days in the month landed on each mood (one sticker per day). */
export function monthMoodCounts(days: Map<string, JournalEntry[]>, month: Month): Partial<Record<MoodLabel, number>> {
  const prefix = `${monthKey(month)}-`;
  const counts: Partial<Record<MoodLabel, number>> = {};
  for (const [key, list] of days) {
    if (!key.startsWith(prefix)) continue;
    const label = daySticker(list);
    if (label) counts[label] = (counts[label] ?? 0) + 1;
  }
  return counts;
}
