import Link from "next/link";
import { SyncManager } from "./SyncManager";

const LINKS = [
  { href: "/journal", label: "Journal" },
  { href: "/calendar", label: "Calendar" },
  { href: "/library", label: "Library" },
  { href: "/account", label: "Account" },
];

/** Page frame with the top navigation, shared by the signed-in sections. */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-4 pb-16 sm:px-6">
      <nav className="flex items-center justify-between gap-3 py-5">
        <div className="flex items-center gap-3">
          <Link href="/" className="font-semibold tracking-tight">
            Moodtape
          </Link>
          <SyncManager />
        </div>
        <div className="flex items-center gap-4 text-sm sm:gap-5">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="text-foreground/70 hover:text-foreground">
              {link.label}
            </Link>
          ))}
        </div>
      </nav>
      <main className="flex-1 pt-4">{children}</main>
    </div>
  );
}
