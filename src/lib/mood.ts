/**
 * The mood model.
 *
 * A mood is a point on two axes, each from -1 to 1:
 *   valence — how pleasant it feels (sad, upset … happy, content)
 *   energy  — how activated it feels (drained, calm … excited, tense)
 *
 * A need is the direction the user wants music to take them:
 *   lift   — raise the mood and energy
 *   keep   — stay where they are
 *   soften — bring the energy down toward calm or reflection
 */

export type Need = "lift" | "keep" | "soften";

export const NEEDS: readonly Need[] = ["lift", "keep", "soften"];

export interface Mood {
  valence: number;
  energy: number;
}

export type MoodLabel = "energized" | "content" | "tense" | "low" | "neutral";

export function clamp(n: number, min = -1, max = 1): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(max, Math.max(min, n));
}

export function normalizeMood(mood: Mood): Mood {
  return { valence: round(clamp(mood.valence)), energy: round(clamp(mood.energy)) };
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Below this distance from the centre on both axes, a mood counts as neutral. */
const NEUTRAL_ZONE = 0.15;

export function moodLabel({ valence, energy }: Mood): MoodLabel {
  if (Math.abs(valence) < NEUTRAL_ZONE && Math.abs(energy) < NEUTRAL_ZONE) return "neutral";
  if (valence >= 0) return energy >= 0 ? "energized" : "content";
  return energy >= 0 ? "tense" : "low";
}

export const MOOD_INFO: Record<MoodLabel, { name: string; emoji: string; description: string }> = {
  energized: { name: "Energized", emoji: "🤩", description: "Upbeat and full of energy" },
  content: { name: "Content", emoji: "😌", description: "Happy and at ease" },
  tense: { name: "Tense", emoji: "😣", description: "Stressed, frustrated or on edge" },
  low: { name: "Low", emoji: "😔", description: "Sad, tired or down" },
  neutral: { name: "Neutral", emoji: "🙂", description: "Somewhere in the middle" },
};

/**
 * Tailwind classes for each mood's color. Written out in full (not built from the label)
 * so Tailwind can find them when generating CSS.
 */
export const MOOD_STYLES: Record<
  MoodLabel,
  { solid: string; tint: string; text: string; border: string; edge: string; ring: string; dot: string }
> = {
  energized: {
    solid: "bg-mood-energized text-accent-foreground",
    tint: "bg-mood-energized/15",
    text: "text-mood-energized",
    border: "border-mood-energized",
    edge: "border-l-mood-energized",
    ring: "ring-mood-energized",
    dot: "bg-mood-energized",
  },
  content: {
    solid: "bg-mood-content text-accent-foreground",
    tint: "bg-mood-content/15",
    text: "text-mood-content",
    border: "border-mood-content",
    edge: "border-l-mood-content",
    ring: "ring-mood-content",
    dot: "bg-mood-content",
  },
  tense: {
    solid: "bg-mood-tense text-accent-foreground",
    tint: "bg-mood-tense/15",
    text: "text-mood-tense",
    border: "border-mood-tense",
    edge: "border-l-mood-tense",
    ring: "ring-mood-tense",
    dot: "bg-mood-tense",
  },
  low: {
    solid: "bg-mood-low text-accent-foreground",
    tint: "bg-mood-low/15",
    text: "text-mood-low",
    border: "border-mood-low",
    edge: "border-l-mood-low",
    ring: "ring-mood-low",
    dot: "bg-mood-low",
  },
  neutral: {
    solid: "bg-mood-neutral text-accent-foreground",
    tint: "bg-mood-neutral/20",
    text: "text-mood-neutral",
    border: "border-mood-neutral",
    edge: "border-l-mood-neutral",
    ring: "ring-mood-neutral",
    dot: "bg-mood-neutral",
  },
};

/** CSS variable holding a mood's color, e.g. for setting --accent. */
export function moodColorVar(label: MoodLabel): string {
  return `var(--mood-${label})`;
}

/**
 * Where the playlist should end up, given where the user is and what they need.
 * The playlist will travel from `current` toward this target.
 */
export function targetMood(current: Mood, need: Need): Mood {
  const { valence, energy } = normalizeMood(current);
  switch (need) {
    case "keep":
      return { valence, energy };
    case "lift":
      return normalizeMood({ valence: valence + 0.5, energy: energy + 0.4 });
    case "soften":
      // Calm things down, and ease strong feelings (good or bad) toward the middle.
      return normalizeMood({ valence: valence * 0.7, energy: energy - 0.5 });
  }
}

/** Generic wording, used when the AI's personalised wording isn't available. */
export const DEFAULT_NEED_OPTIONS: Record<Need, string> = {
  lift: "Lift me up",
  keep: "Keep me where I am",
  soften: "Help me wind down",
};
