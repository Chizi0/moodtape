"use client";

import type { Feedback } from "@/lib/playlist";

/** "Did this playlist fit how you wanted to feel?" with a yes/no answer that can be changed. */
export function PlaylistFeedback({
  feedback,
  onAnswer,
}: {
  feedback: Feedback | undefined;
  onAnswer: (fit: Feedback["fit"]) => void;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-foreground/5 p-4" role="group" aria-labelledby="fit-question">
      <p id="fit-question" className="text-sm font-medium">
        {feedback ? (feedback.fit === "yes" ? "Glad it fit. Thanks!" : "Thanks. Try making a new one, or add your taste above.") : "Did this playlist fit how you wanted to feel?"}
      </p>
      <div className="flex gap-2">
        {(
          [
            ["yes", "👍", "Yes"],
            ["no", "👎", "Not really"],
          ] as const
        ).map(([fit, emoji, label]) => {
          const chosen = feedback?.fit === fit;
          return (
            <button
              key={fit}
              type="button"
              onClick={() => onAnswer(fit)}
              aria-pressed={chosen}
              className={`flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm transition-colors ${
                chosen ? "border-transparent bg-accent text-accent-foreground" : "border-foreground/20 hover:border-foreground/40"
              }`}
            >
              <span aria-hidden>{emoji}</span>
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
