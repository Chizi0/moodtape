"use client";

import { PLATFORM_INFO, PLATFORMS, type Platform } from "@/lib/playlist";

export function PlatformPicker({ value, onChange }: { value: Platform; onChange: (p: Platform) => void }) {
  return (
    <div role="radiogroup" aria-label="Streaming platform" className="flex rounded-full border border-foreground/15 p-0.5 text-xs">
      {PLATFORMS.map((p) => (
        <button
          key={p}
          type="button"
          role="radio"
          aria-checked={value === p}
          onClick={() => onChange(p)}
          className={`rounded-full px-3 py-1 transition-colors ${
            value === p ? "bg-accent text-accent-foreground" : "text-foreground/70 hover:text-foreground"
          }`}
        >
          {PLATFORM_INFO[p].name}
        </button>
      ))}
    </div>
  );
}
