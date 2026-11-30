/**
 * Shapes shared by the check-in screens and the check-in API routes.
 * Safe to import on both client and server.
 */
import { z } from "zod";
import { moodLabel, NEEDS, normalizeMood, targetMood, type Mood, type Need } from "./mood";

export const MAX_ENTRY_LENGTH = 20_000;

const MoodSchema = z.object({ valence: z.number(), energy: z.number() });

/* ---------- Step 1: read the entry, ask follow-up questions ---------- */

export const QuestionsRequestSchema = z.object({
  entryText: z.string().trim().min(1).max(MAX_ENTRY_LENGTH),
});

/** What Claude returns for step 1 (validated by structured outputs). */
export const QuestionsOutputSchema = z.object({
  mood: MoodSchema,
  reflection: z.string(),
  questions: z.array(
    z.object({
      prompt: z.string(),
      options: z.array(z.string()),
    }),
  ),
  needOptions: z.object({ lift: z.string(), keep: z.string(), soften: z.string() }),
  supportNote: z.string().nullable(),
});
export type QuestionsOutput = z.infer<typeof QuestionsOutputSchema>;

/* ---------- Step 2: refine the mood from the answers ---------- */

export const AnswerSchema = z.object({
  prompt: z.string().max(500),
  answer: z.string().max(500),
});
export type Answer = z.infer<typeof AnswerSchema>;

export const ResultRequestSchema = z.object({
  entryText: z.string().trim().min(1).max(MAX_ENTRY_LENGTH),
  initialMood: MoodSchema,
  answers: z.array(AnswerSchema).max(5),
});

export const ResultOutputSchema = z.object({
  mood: MoodSchema,
  reflection: z.string(),
});
export type ResultOutput = z.infer<typeof ResultOutputSchema>;

/* ---------- What gets saved on the entry ---------- */

export const CheckInSchema = z.object({
  mood: MoodSchema,
  label: z.enum(["energized", "content", "tense", "low", "neutral"]),
  need: z.enum(NEEDS as [Need, ...Need[]]),
  /** The wording of the option the user picked, e.g. "Keep these good vibes going". */
  needText: z.string().optional(),
  target: MoodSchema,
  reflection: z.string(),
  answers: z.array(AnswerSchema),
  completedAt: z.string(),
});
export type CheckIn = z.infer<typeof CheckInSchema>;

export function buildCheckIn(args: {
  mood: Mood;
  need: Need;
  needText?: string;
  reflection: string;
  answers: Answer[];
  now?: Date;
}): CheckIn {
  const mood = normalizeMood(args.mood);
  return {
    mood,
    label: moodLabel(mood),
    need: args.need,
    ...(args.needText ? { needText: args.needText } : {}),
    target: targetMood(mood, args.need),
    reflection: args.reflection.trim(),
    answers: args.answers,
    completedAt: (args.now ?? new Date()).toISOString(),
  };
}
