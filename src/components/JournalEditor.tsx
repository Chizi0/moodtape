"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { appendTranscript, EntryStorageError, mergeSource, type JournalEntry } from "@/lib/entries";
import { formatDay, formatTime, wordCount } from "@/lib/format";
import { entryStore, useHydrated } from "@/hooks/useEntries";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { MicButton } from "./MicButton";

interface Props {
  /** The entry being edited; omit to write a new one. */
  entry?: JournalEntry;
}

export function JournalEditor({ entry }: Props) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [text, setText] = useState(entry?.text ?? "");
  const [typed, setTyped] = useState(entry ? entry.source !== "voice" : false);
  const [dictated, setDictated] = useState(entry ? entry.source !== "typed" : false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Set once saved or deleted, so the form can't be submitted twice while navigating away.
  const [done, setDone] = useState(false);

  const onFinalText = useCallback((transcript: string) => {
    setText((current) => appendTranscript(current, transcript));
    setDictated(true);
  }, []);
  const speech = useSpeechRecognition({ onFinalText });

  const dirty = text.trim() !== (entry?.text ?? "");
  const canSave = text.trim().length > 0 && dirty && !speech.listening && !done;

  // Warn before closing the tab with unsaved writing.
  useEffect(() => {
    if (!dirty || done) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, done]);

  function save() {
    if (!canSave) return;
    const input = { text, source: mergeSource(typed, dictated) };
    try {
      setDone(true);
      if (entry) {
        entryStore.update(entry.id, input);
        router.push("/journal");
      } else {
        // A new entry goes straight on to the mood check-in.
        const created = entryStore.create(input);
        router.push(`/journal/${created.id}/check-in`);
      }
    } catch (err) {
      setDone(false);
      setSaveError(err instanceof EntryStorageError ? err.message : "Couldn't save your entry.");
    }
  }

  function remove() {
    if (!entry) return;
    if (!window.confirm("Delete this entry? This can't be undone.")) return;
    try {
      setDone(true);
      router.replace("/journal");
      entryStore.remove(entry.id);
    } catch (err) {
      setDone(false);
      setSaveError(err instanceof EntryStorageError ? err.message : "Couldn't delete the entry.");
    }
  }

  const date = entry ? new Date(entry.createdAt) : new Date();
  // Dates depend on the viewer's time zone and locale, so only render them in the browser.
  const showDate = hydrated;

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <header>
        <p className="text-sm text-foreground/60">
          {entry ? (showDate ? formatTime(date) : " ") : "Today"}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {showDate ? formatDay(date) : entry ? "Journal entry" : "New entry"}
        </h1>
      </header>

      <label htmlFor="entry-text" className="sr-only">
        Journal entry
      </label>
      <textarea
        id="entry-text"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setTyped(true);
          setSaveError(null);
        }}
        placeholder="How was your day? What's on your mind?"
        rows={12}
        autoFocus={!entry}
        className="min-h-64 w-full resize-y rounded-2xl border border-foreground/15 bg-transparent p-4 text-base leading-relaxed outline-none placeholder:text-foreground/40 focus:border-foreground/40"
      />

      {speech.listening && (
        <p aria-live="polite" className="min-h-6 text-sm italic text-foreground/60">
          {speech.interim || "Listening…"}
        </p>
      )}
      {(speech.error || saveError) && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {saveError ?? speech.error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <MicButton
          supported={speech.supported}
          listening={speech.listening}
          onStart={speech.start}
          onStop={speech.stop}
        />
        <span className="text-sm text-foreground/50">{wordCount(text)} words</span>

        <div className="ml-auto flex items-center gap-3">
          {entry && (
            <button
              type="button"
              onClick={remove}
              className="rounded-full px-4 py-2 text-sm text-red-600 hover:bg-red-600/10 dark:text-red-400"
            >
              Delete
            </button>
          )}
          <button
            type="submit"
            disabled={!canSave}
            className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-foreground transition-opacity disabled:opacity-40"
          >
            {entry ? "Save changes" : "Save entry"}
          </button>
        </div>
      </div>

      {speech.supported && (
        <p className="text-xs text-foreground/50">
          Voice is transcribed by your browser. Some browsers, such as Chrome, send the audio to
          their own speech service to do this.
        </p>
      )}
    </form>
  );
}
