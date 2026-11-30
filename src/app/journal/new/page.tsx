import type { Metadata } from "next";
import { JournalEditor } from "@/components/JournalEditor";

export const metadata: Metadata = { title: "New entry · Moodtape" };

export default function NewEntryPage() {
  return <JournalEditor />;
}
