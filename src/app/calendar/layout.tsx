import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = { title: "Mood calendar · Moodtape" };

export default function CalendarLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
