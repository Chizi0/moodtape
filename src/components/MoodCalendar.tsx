"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import {
  addMonths,
  dayKey,
  dayMood,
  daySticker,
  entriesByDay,
  localeFirstDayOfWeek,
  monthGrid,
  monthKey,
  monthMoodCounts,
  monthOf,
  parseDayKey,
  parseMonthKey,
  weekdayNames,
  type Month,
} from "@/lib/calendar";
import type { JournalEntry } from "@/lib/entries";
import { formatDay, formatTime } from "@/lib/format";
import { MOOD_INFO, MOOD_STYLES, moodLabel, type MoodLabel } from "@/lib/mood";
import { useEntries } from "@/hooks/useEntries";
import { useLibrary } from "@/hooks/useLibrary";

const monthTitle = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const MOOD_ORDER: MoodLabel[] = ["energized", "content", "neutral", "tense", "low"];

/** Month view with a mood sticker on each day. State lives in the URL: ?month=2026-11&day=2026-11-30 */
export function MoodCalendar() {
  const entries = useEntries();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const today = dayKey(new Date());
  const selectedDay = parseDayKey(params.get("day")) ? params.get("day")! : null;
  const month: Month =
    parseMonthKey(params.get("month")) ?? monthOf(parseDayKey(selectedDay) ?? new Date());

  const days = useMemo(() => entriesByDay(entries), [entries]);
  const firstDay = useMemo(() => localeFirstDayOfWeek(), []);
  const grid = monthGrid(month, firstDay);
  const weekdays = weekdayNames(firstDay, undefined, "short");
  const counts = monthMoodCounts(days, month);

  function go(next: { month?: Month; day?: string | null }) {
    const q = new URLSearchParams();
    q.set("month", monthKey(next.month ?? month));
    const day = next.day === undefined ? selectedDay : next.day;
    if (day) q.set("day", day);
    router.replace(`${pathname}?${q}`, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{monthTitle.format(new Date(month.year, month.month, 1))}</h1>
        <div className="flex items-center gap-1">
          <NavButton label="Previous month" onClick={() => go({ month: addMonths(month, -1), day: null })}>
            ‹
          </NavButton>
          <button
            type="button"
            onClick={() => go({ month: monthOf(new Date()), day: today })}
            className="rounded-full border border-foreground/15 px-3 py-1.5 text-sm hover:border-foreground/40"
          >
            Today
          </button>
          <NavButton label="Next month" onClick={() => go({ month: addMonths(month, 1), day: null })}>
            ›
          </NavButton>
        </div>
      </header>

      <table className="w-full table-fixed border-separate border-spacing-1">
        <caption className="sr-only">Mood calendar. Choose a day to see its entries.</caption>
        <thead>
          <tr>
            {weekdays.map((name) => (
              <th key={name} scope="col" className="pb-1 text-xs font-normal text-foreground/50">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.map((week) => (
            <tr key={week[0].key}>
              {week.map((cell) => {
                const dayEntries = days.get(cell.key);
                const sticker = daySticker(dayEntries);
                const selected = cell.key === selectedDay;
                const isToday = cell.key === today;
                const label = [
                  formatDay(cell.date),
                  sticker ? MOOD_INFO[sticker].name : null,
                  dayEntries?.length ? `${dayEntries.length} ${dayEntries.length === 1 ? "entry" : "entries"}` : "no entries",
                ]
                  .filter(Boolean)
                  .join(", ");
                return (
                  <td key={cell.key} className="p-0">
                    <button
                      type="button"
                      onClick={() => go({ day: selected ? null : cell.key, month: monthOf(cell.date) })}
                      aria-label={label}
                      aria-pressed={selected}
                      className={`flex aspect-square w-full flex-col items-center justify-start gap-0.5 rounded-xl p-1 transition-colors sm:p-1.5 ${
                        sticker ? MOOD_STYLES[sticker].tint : dayEntries ? "bg-foreground/5" : ""
                      } ${selected ? "ring-2 ring-foreground/70" : "hover:ring-1 hover:ring-foreground/20"} ${
                        cell.inMonth ? "" : "opacity-35"
                      }`}
                    >
                      <span
                        className={`text-xs tabular-nums ${
                          isToday ? "rounded-full bg-accent px-1.5 font-semibold text-accent-foreground" : "text-foreground/60"
                        }`}
                      >
                        {cell.date.getDate()}
                      </span>
                      {sticker ? (
                        <span aria-hidden className="text-xl leading-none sm:text-3xl">
                          {MOOD_INFO[sticker].emoji}
                        </span>
                      ) : dayEntries ? (
                        <span aria-hidden className="mt-1 size-1.5 rounded-full bg-foreground/40" />
                      ) : null}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <MonthSummary counts={counts} />

      {selectedDay && <DayDetail dayKeyValue={selectedDay} entries={days.get(selectedDay) ?? []} />}
    </div>
  );
}

function NavButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex size-9 items-center justify-center rounded-full text-xl hover:bg-foreground/10"
    >
      {children}
    </button>
  );
}

function MonthSummary({ counts }: { counts: Partial<Record<MoodLabel, number>> }) {
  const present = MOOD_ORDER.filter((m) => counts[m]);
  if (!present.length) {
    return <p className="text-sm text-foreground/50">No mood check-ins this month yet.</p>;
  }
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Moods this month">
      {present.map((m) => (
        <li key={m} className="flex items-center gap-1.5 rounded-full border border-foreground/10 px-3 py-1 text-sm">
          <span aria-hidden className={`size-2.5 rounded-full ${MOOD_STYLES[m].dot}`} />
          <span aria-hidden>{MOOD_INFO[m].emoji}</span>
          <span>{MOOD_INFO[m].name}</span>
          <span className="tabular-nums text-foreground/50">
            {counts[m]} {counts[m] === 1 ? "day" : "days"}
          </span>
        </li>
      ))}
    </ul>
  );
}

function DayDetail({ dayKeyValue, entries }: { dayKeyValue: string; entries: JournalEntry[] }) {
  const library = useLibrary();
  const date = parseDayKey(dayKeyValue)!;
  const overall = dayMood(entries);
  const overallInfo = overall ? MOOD_INFO[moodLabel(overall)] : null;

  return (
    <section aria-labelledby="day-heading" className="flex flex-col gap-3 rounded-2xl border border-foreground/10 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="day-heading" className="font-semibold">
          {formatDay(date)}
        </h2>
        {overall && overallInfo && overall.checkIns > 1 && (
          <p className="text-sm text-foreground/70">
            Overall {overallInfo.emoji} <strong className="font-medium">{overallInfo.name}</strong>
            <span className="text-foreground/50"> · average of {overall.checkIns} check-ins</span>
          </p>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="flex flex-wrap items-center gap-3 text-sm text-foreground/60">
          <span>No entries this day.</span>
          {dayKeyValue === dayKey(new Date()) && (
            <Link href="/journal/new" className="rounded-full bg-accent px-4 py-1.5 font-medium text-accent-foreground">
              Write today&apos;s entry
            </Link>
          )}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {entries.map((entry) => {
            const mood = entry.checkIn ? MOOD_INFO[entry.checkIn.label] : null;
            const saved = library.filter((p) => p.entryId === entry.id);
            return (
              <li
                key={entry.id}
                className={`flex flex-col gap-2 rounded-xl border-l-4 p-4 ${
                  entry.checkIn
                    ? `${MOOD_STYLES[entry.checkIn.label].border} ${MOOD_STYLES[entry.checkIn.label].tint}`
                    : "border-foreground/20 bg-foreground/5"
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-medium">
                    {mood ? `${mood.emoji} ${mood.name}` : "No check-in yet"}
                  </span>
                  <span className="text-xs text-foreground/50">{formatTime(entry.createdAt)}</span>
                </div>
                <p className="line-clamp-3 whitespace-pre-line text-sm text-foreground/70">{entry.text}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  <Link href={`/journal/${entry.id}`} className="underline underline-offset-4">
                    Read entry
                  </Link>
                  <Link href={`/journal/${entry.id}/check-in`} className="underline underline-offset-4">
                    {entry.playlist ? `Playlist: ${entry.playlist.title}` : entry.checkIn ? "Make a playlist" : "Do a check-in"}
                  </Link>
                  {saved.map((p) => (
                    <Link key={p.id} href={`/library/${p.id}`} className="text-foreground/70 underline underline-offset-4">
                      Saved: {p.name}
                    </Link>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
