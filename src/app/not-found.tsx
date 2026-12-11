import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-4 py-16 sm:px-6">
      <Logo />
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">This page skipped a beat</h1>
        <p className="text-foreground/70">There&apos;s nothing here. The link may be old or mistyped.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/journal" className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground">
          Go to your journal
        </Link>
        <Link href="/" className="rounded-full border border-foreground/20 px-5 py-2.5 text-sm">
          Home
        </Link>
      </div>
    </main>
  );
}
