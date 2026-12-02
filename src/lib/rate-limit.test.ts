import { describe, expect, it } from "vitest";
import { DEFAULT_LIMITS, decide, limitFor, limitMessage, startOfUtcDay } from "./rate-limit";

describe("decide", () => {
  const limit = { perMinute: 5, perDay: 20 };

  it("allows usage under both limits", () => {
    expect(decide(limit, { lastMinute: 4, today: 19 })).toEqual({ allowed: true });
  });

  it("blocks at the daily limit first", () => {
    expect(decide(limit, { lastMinute: 0, today: 20 })).toEqual({ allowed: false, window: "day" });
    expect(decide(limit, { lastMinute: 9, today: 25 })).toEqual({ allowed: false, window: "day" });
  });

  it("blocks bursts within a minute", () => {
    expect(decide(limit, { lastMinute: 5, today: 6 })).toEqual({ allowed: false, window: "minute" });
  });
});

describe("limitFor", () => {
  it("uses defaults, and a valid daily override from the environment", () => {
    expect(limitFor("playlist", {})).toEqual(DEFAULT_LIMITS.playlist);
    expect(limitFor("playlist", { LIMIT_PLAYLISTS_PER_DAY: "3" })).toEqual({ perMinute: 5, perDay: 3 });
  });

  it("ignores invalid overrides", () => {
    for (const bad of ["0", "-1", "abc", "2.5", ""]) {
      expect(limitFor("check_in", { LIMIT_CHECK_INS_PER_DAY: bad })).toEqual(DEFAULT_LIMITS.check_in);
    }
  });
});

describe("helpers", () => {
  it("finds midnight UTC", () => {
    expect(startOfUtcDay(new Date("2026-12-02T23:59:59Z")).toISOString()).toBe("2026-12-02T00:00:00.000Z");
  });

  it("explains the limit", () => {
    expect(limitMessage("playlist", "day", { perMinute: 5, perDay: 15 })).toMatch(/today's limit of 15 playlists/);
    expect(limitMessage("spotify_save", "minute", { perMinute: 5, perDay: 15 })).toMatch(/Wait a moment/);
  });
});
