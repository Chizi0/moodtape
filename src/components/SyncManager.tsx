"use client";

import Link from "next/link";
import { useEffect } from "react";
import { startSync, useSyncState } from "@/hooks/useSync";

/** Starts account sync and shows its status in the navigation. */
export function SyncManager() {
  const { status, pending } = useSyncState();

  useEffect(() => {
    void startSync();
  }, []);

  if (status === "local" || status === "idle") return null;

  const label =
    status === "syncing"
      ? "Saving…"
      : status === "offline"
        ? `Offline · ${pending} unsaved`
        : "Saved";
  const color = status === "offline" ? "bg-amber-500" : status === "syncing" ? "bg-foreground/40 animate-pulse" : "bg-emerald-500";

  return (
    <Link
      href="/account"
      title={status === "offline" ? "Some changes are only in this browser. They'll save to your account when you're back online." : "Your journal is saved to your account."}
      className="flex items-center gap-1.5 text-xs text-foreground/50 hover:text-foreground"
    >
      <span aria-hidden className={`size-2 rounded-full ${color}`} />
      <span className="hidden sm:inline">{label}</span>
      <span className="sr-only sm:hidden">{label}</span>
    </Link>
  );
}
