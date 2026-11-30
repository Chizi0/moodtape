import Link from "next/link";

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
          Coming soon
        </p>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Moodtape</h1>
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

      <Link
        href="/journal/new"
        className="self-start rounded-full bg-foreground px-6 py-3 font-medium text-background"
      >
        Start journaling
      </Link>
    </main>
  );
}
