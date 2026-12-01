"use client";

import { Suspense } from "react";
import { MoodCalendar } from "@/components/MoodCalendar";
import { useHydrated } from "@/hooks/useEntries";

export default function CalendarPage() {
  // The calendar depends on the viewer's time zone and on-device data, so render it in the browser only.
  const hydrated = useHydrated();
  return <Suspense fallback={null}>{hydrated ? <MoodCalendar /> : null}</Suspense>;
}
