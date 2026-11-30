import Link from "next/link";

export default function JournalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-4 pb-16 sm:px-6">
      <nav className="flex items-center justify-between py-5">
        <Link href="/" className="font-semibold tracking-tight">
          Moodtape
        </Link>
        <Link href="/journal" className="text-sm text-foreground/70 hover:text-foreground">
          Journal
        </Link>
      </nav>
      <main className="flex-1 pt-4">{children}</main>
    </div>
  );
}
