"use client";

import { useCallback, useEffect, useState } from "react";
import { buildCheckIn, type Answer, type QuestionsOutput } from "@/lib/checkin";
import { EntryStorageError, type JournalEntry } from "@/lib/entries";
import { NEEDS, type Mood, type Need } from "@/lib/mood";
import { entryStore } from "@/hooks/useEntries";
import { CheckInSummary } from "./CheckInSummary";

type Step =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "question"; index: number }
  | { kind: "need" }
  | { kind: "saving" };

async function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
  return data as T;
}

export function CheckInFlow({ entry }: { entry: JournalEntry }) {
  const [redo, setRedo] = useState(false);
  if (entry.checkIn && !redo) {
    return <CheckInSummary entry={entry} checkIn={entry.checkIn} onRedo={() => setRedo(true)} />;
  }
  return <CheckInQuestions entry={entry} />;
}

function CheckInQuestions({ entry }: { entry: JournalEntry }) {
  const [step, setStep] = useState<Step>({ kind: "loading" });
  const [read, setRead] = useState<QuestionsOutput | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    postJson<QuestionsOutput>("/api/check-in/questions", { entryText: entry.text }, controller.signal)
      .then((data) => {
        setRead(data);
        setStep(data.questions.length ? { kind: "question", index: 0 } : { kind: "need" });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setStep({ kind: "error", message: err instanceof Error ? err.message : String(err) });
      });
    return () => controller.abort();
  }, [entry.text, attempt]);

  const retry = useCallback(() => {
    setStep({ kind: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  function answer(index: number, value: string | null) {
    if (!read) return;
    const question = read.questions[index];
    const next = value ? [...answers, { prompt: question.prompt, answer: value }] : answers;
    setAnswers(next);
    setStep(index + 1 < read.questions.length ? { kind: "question", index: index + 1 } : { kind: "need" });
  }

  async function chooseNeed(need: Need) {
    if (!read) return;
    setStep({ kind: "saving" });

    // Refine the mood with the answers; if that fails, fall back to the first read.
    let mood: Mood = read.mood;
    let reflection = read.reflection;
    if (answers.length) {
      try {
        const result = await postJson<{ mood: Mood; reflection: string }>("/api/check-in/result", {
          entryText: entry.text,
          initialMood: read.mood,
          answers,
        });
        mood = result.mood;
        reflection = result.reflection;
      } catch {
        // Keep the first read.
      }
    }

    try {
      entryStore.setCheckIn(
        entry.id,
        buildCheckIn({ mood, need, needText: read.needOptions[need], reflection, answers }),
      );
      // The saved check-in now renders via CheckInFlow → CheckInSummary.
    } catch (err) {
      setStep({
        kind: "error",
        message: err instanceof EntryStorageError ? err.message : "Couldn't save your check-in.",
      });
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-sm text-foreground/60">Check-in</p>
        <h1 className="text-2xl font-semibold tracking-tight">How are you, really?</h1>
      </header>

      {read?.supportNote && (
        <p role="note" className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          {read.supportNote}
        </p>
      )}

      {step.kind === "loading" && <Pending text="Reading your entry…" />}

      {step.kind === "error" && (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-red-600 dark:text-red-400">
            {step.message}
          </p>
          <button type="button" onClick={retry} className="rounded-full border border-foreground/20 px-4 py-2 text-sm">
            Try again
          </button>
        </div>
      )}

      {read && step.kind === "question" && (
        <Question
          key={step.index}
          reflection={step.index === 0 ? read.reflection : null}
          progress={`${step.index + 1} of ${read.questions.length + 1}`}
          prompt={read.questions[step.index].prompt}
          options={read.questions[step.index].options}
          onAnswer={(value) => answer(step.index, value)}
        />
      )}

      {read && step.kind === "need" && (
        <Question
          reflection={read.questions.length ? null : read.reflection}
          progress={`${read.questions.length + 1} of ${read.questions.length + 1}`}
          prompt="What do you need from your music right now?"
          options={NEEDS.map((n) => read.needOptions[n])}
          onAnswer={(value) => {
            const need = NEEDS.find((n) => read.needOptions[n] === value);
            if (need) chooseNeed(need);
          }}
          skippable={false}
        />
      )}

      {step.kind === "saving" && <Pending text="Tuning in to your mood…" />}

      <p className="text-xs text-foreground/50">
        Your entry and answers are sent to Anthropic&apos;s Claude to understand your mood. They aren&apos;t
        stored anywhere except this browser.
      </p>
    </div>
  );
}

function Question(props: {
  reflection: string | null;
  progress: string;
  prompt: string;
  options: string[];
  onAnswer: (value: string | null) => void;
  skippable?: boolean;
}) {
  const { reflection, progress, prompt, options, onAnswer, skippable = true } = props;
  return (
    <section className="flex flex-col gap-4">
      {reflection && <p className="text-lg text-foreground/80">{reflection}</p>}
      <div>
        <p className="text-xs uppercase tracking-widest text-foreground/50">{progress}</p>
        <h2 className="mt-1 text-xl font-semibold">{prompt}</h2>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onAnswer(option)}
            className="rounded-2xl border border-foreground/15 px-4 py-3 text-left transition-colors hover:border-foreground/40 hover:bg-foreground/5"
          >
            {option}
          </button>
        ))}
      </div>
      {skippable && (
        <button
          type="button"
          onClick={() => onAnswer(null)}
          className="self-start text-sm text-foreground/50 underline underline-offset-4"
        >
          Skip this question
        </button>
      )}
    </section>
  );
}

function Pending({ text }: { text: string }) {
  return (
    <p aria-live="polite" className="flex items-center gap-3 text-foreground/70">
      <span className="size-3 animate-pulse rounded-full bg-foreground/60" aria-hidden />
      {text}
    </p>
  );
}
