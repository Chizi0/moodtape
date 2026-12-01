import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = { title: "Library · Moodtape" };

export default function LibraryLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
