"use client";

import { useEffect, useMemo } from "react";
import { dayKey, daySticker, entriesByDay } from "@/lib/calendar";
import { moodColorVar } from "@/lib/mood";
import { useEntries } from "@/hooks/useEntries";

/** Tints buttons and highlights with today's mood (the default orange until there's a check-in today). */
export function MoodAccent() {
  const entries = useEntries();
  const today = useMemo(() => daySticker(entriesByDay(entries).get(dayKey(new Date()))), [entries]);

  useEffect(() => {
    const root = document.documentElement;
    if (today) root.style.setProperty("--accent", moodColorVar(today));
    else root.style.removeProperty("--accent");
  }, [today]);

  return null;
}
