import Link from "next/link";
import { Logo } from "@/components/Logo";

const steps = [
  { title: "Journal", body: "Type or speak about your day." },
  { title: "Check in", body: "Answer a few questions about what you need right now." },
  { title: "Listen", body: "Get a playlist that lifts, keeps or softens your mood." },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-10 px-6 py-16">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-medium uppercase tracking-widest text-foreground/60">
          Your mood journal
        </p>
        <h1>
          <Logo size="lg" href={null} />
        </h1>
        <p className="text-lg text-foreground/80">
          A journal that turns your day into a playlist.
        </p>
      </header>

      <ol className="grid gap-4 sm:grid-cols-3">
        {steps.map((step, i) => (
          <li key={step.title} className="rounded-2xl border border-foreground/10 p-5">
            <span className="text-sm text-foreground/50">{i + 1}</span>
            <h2 className="mt-1 font-semibold">{step.title}</h2>
            <p className="mt-1 text-sm text-foreground/70">{step.body}</p>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Link href="/journal/new" className="rounded-full bg-accent px-6 py-3 font-medium text-accent-foreground">
          Start journaling
        </Link>
        <Link href="/journal" className="text-sm text-foreground/70 underline underline-offset-4">
          Journal
        </Link>
        <Link href="/calendar" className="text-sm text-foreground/70 underline underline-offset-4">
          Mood calendar
        </Link>
        <Link href="/library" className="text-sm text-foreground/70 underline underline-offset-4">
          Library
        </Link>
      </div>

      <footer className="text-xs text-foreground/50">
        <Link href="/privacy" className="underline underline-offset-4">
          Privacy
        </Link>
      </footer>
    </main>
  );
}
