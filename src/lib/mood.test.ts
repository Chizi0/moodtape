import { describe, expect, it } from "vitest";
import { clamp, moodLabel, normalizeMood, targetMood } from "./mood";

describe("moodLabel", () => {
  it("names each quadrant", () => {
    expect(moodLabel({ valence: 0.8, energy: 0.7 })).toBe("energized");
    expect(moodLabel({ valence: 0.6, energy: -0.5 })).toBe("content");
    expect(moodLabel({ valence: -0.6, energy: 0.6 })).toBe("tense");
    expect(moodLabel({ valence: -0.7, energy: -0.6 })).toBe("low");
  });

  it("treats moods near the centre as neutral", () => {
    expect(moodLabel({ valence: 0.1, energy: -0.1 })).toBe("neutral");
    expect(moodLabel({ valence: 0.1, energy: 0.5 })).toBe("energized");
  });
});

describe("targetMood", () => {
  const happy = { valence: 0.7, energy: 0.6 };
  const sad = { valence: -0.6, energy: -0.5 };
  const stressed = { valence: -0.5, energy: 0.7 };

  it("keep stays in place", () => {
    expect(targetMood(happy, "keep")).toEqual(happy);
  });

  it("lift raises valence and energy, capped at 1", () => {
    expect(targetMood(sad, "lift")).toEqual({ valence: -0.1, energy: -0.1 });
    expect(targetMood(happy, "lift")).toEqual({ valence: 1, energy: 1 });
  });

  it("soften lowers energy and eases valence toward the middle", () => {
    const calmer = targetMood(happy, "soften");
    expect(calmer.energy).toBeLessThan(happy.energy);
    expect(calmer.valence).toBeGreaterThan(0);
    expect(calmer.valence).toBeLessThan(happy.valence);

    expect(targetMood(stressed, "soften")).toEqual({ valence: -0.35, energy: 0.2 });
    expect(targetMood(sad, "soften").energy).toBe(-1);
  });
});

describe("normalizeMood", () => {
  it("clamps, rounds and handles bad numbers", () => {
    expect(normalizeMood({ valence: 1.7, energy: -0.12345 })).toEqual({ valence: 1, energy: -0.12 });
    expect(clamp(Number.NaN)).toBe(0);
  });
});
