import { describe, expect, it } from "vitest";
import {
  addMonths,
  dayKey,
  dayMood,
  daySticker,
  entriesByDay,
  monthGrid,
  monthKey,
  monthMoodCounts,
  parseDayKey,
  parseMonthKey,
  weekdayNames,
} from "./calendar";
import { buildCheckIn } from "./checkin";
import type { JournalEntry } from "./entries";

// Dates are built with local-time constructors so the tests pass in any time zone.
function entry(id: string, date: Date, mood?: { valence: number; energy: number }): JournalEntry {
  const iso = date.toISOString();
  return {
    id,
    text: id,
    source: "typed",
    createdAt: iso,
    updatedAt: iso,
    ...(mood ? { checkIn: buildCheckIn({ mood, need: "keep", reflection: "", answers: [] }) } : {}),
  };
}

const HAPPY = { valence: 0.8, energy: 0.7 };
const LOW = { valence: -0.6, energy: -0.6 };

describe("day and month keys", () => {
  it("uses the local calendar day", () => {
    expect(dayKey(new Date(2026, 10, 30, 23, 59))).toBe("2026-11-30");
    expect(dayKey(new Date(2026, 0, 5, 0, 1))).toBe("2026-01-05");
  });

  it("parses keys and rejects invalid ones", () => {
    expect(dayKey(parseDayKey("2026-02-28")!)).toBe("2026-02-28");
    expect(parseDayKey("2026-02-30")).toBeNull();
    expect(parseDayKey("nope")).toBeNull();
    expect(parseMonthKey("2026-11")).toEqual({ year: 2026, month: 10 });
    expect(parseMonthKey("2026-13")).toBeNull();
    expect(monthKey({ year: 2026, month: 0 })).toBe("2026-01");
  });

  it("adds months across years", () => {
    expect(addMonths({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(addMonths({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
  });
});

describe("monthGrid", () => {
  it("lays out November 2026 starting on Sunday", () => {
    // 1 Nov 2026 is a Sunday; 30 days → 5 weeks.
    const grid = monthGrid({ year: 2026, month: 10 }, 0);
    expect(grid).toHaveLength(5);
    expect(grid[0][0].key).toBe("2026-11-01");
    expect(grid[4][1].key).toBe("2026-11-30");
    expect(grid[4][2]).toMatchObject({ key: "2026-12-01", inMonth: false });
  });

  it("pads with the previous month when the week starts on Monday", () => {
    const grid = monthGrid({ year: 2026, month: 10 }, 1);
    expect(grid[0][0]).toMatchObject({ key: "2026-10-26", inMonth: false });
    expect(grid[0][6].key).toBe("2026-11-01");
    expect(grid).toHaveLength(6);
    expect(grid.every((week) => week.length === 7)).toBe(true);
  });

  it("handles February in a leap year", () => {
    const days = monthGrid({ year: 2028, month: 1 }).flat().filter((d) => d.inMonth);
    expect(days).toHaveLength(29);
  });

  it("names weekdays in display order", () => {
    expect(weekdayNames(1, "en-US")).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    expect(weekdayNames(0, "en-US")[0]).toBe("Sun");
  });
});

describe("grouping entries", () => {
  const morning = entry("morning", new Date(2026, 10, 30, 8), LOW);
  const evening = entry("evening", new Date(2026, 10, 30, 21), HAPPY);
  const unchecked = entry("late", new Date(2026, 10, 30, 23));
  const other = entry("other", new Date(2026, 10, 2, 12), LOW);
  const lastMonth = entry("october", new Date(2026, 9, 31, 12), HAPPY);

  const days = entriesByDay([morning, other, evening, unchecked, lastMonth]);

  it("groups by local day, newest first", () => {
    expect(days.get("2026-11-30")?.map((e) => e.id)).toEqual(["late", "evening", "morning"]);
    expect(days.get("2026-11-02")?.map((e) => e.id)).toEqual(["other"]);
  });

  it("averages the day's check-ins for its sticker, ignoring entries without one", () => {
    // One low + one energized (and an unchecked entry) average to the middle.
    expect(dayMood(days.get("2026-11-30"))).toEqual({ valence: 0.1, energy: 0.05, checkIns: 2 });
    expect(daySticker(days.get("2026-11-30"))).toBe("neutral");
    expect(daySticker([unchecked])).toBeNull();
    expect(daySticker(undefined)).toBeNull();
    expect(dayMood([unchecked])).toBeNull();
  });

  it("makes two sad check-ins and one excited one a low day", () => {
    const day = [
      entry("sad-1", new Date(2026, 10, 5, 9), LOW),
      entry("sad-2", new Date(2026, 10, 5, 13), LOW),
      entry("excited", new Date(2026, 10, 5, 20), HAPPY),
    ];
    expect(daySticker(day)).toBe("low");
  });

  it("uses a single check-in as is", () => {
    expect(daySticker([entry("only", new Date(2026, 10, 6, 9), HAPPY)])).toBe("energized");
  });

  it("counts one sticker per day within the month", () => {
    expect(monthMoodCounts(days, { year: 2026, month: 10 })).toEqual({ neutral: 1, low: 1 });
  });
});
