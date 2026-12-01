import Link from "next/link";

/** Page frame with the top navigation, shared by the journal and library sections. */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-4 pb-16 sm:px-6">
      <nav className="flex items-center justify-between py-5">
        <Link href="/" className="font-semibold tracking-tight">
          Moodtape
        </Link>
        <div className="flex items-center gap-5 text-sm">
          <Link href="/journal" className="text-foreground/70 hover:text-foreground">
            Journal
          </Link>
          <Link href="/calendar" className="text-foreground/70 hover:text-foreground">
            Calendar
          </Link>
          <Link href="/library" className="text-foreground/70 hover:text-foreground">
            Library
          </Link>
        </div>
      </nav>
      <main className="flex-1 pt-4">{children}</main>
    </div>
  );
}
