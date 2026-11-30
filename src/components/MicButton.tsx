"use client";

interface Props {
  supported: boolean;
  listening: boolean;
  onStart: () => void;
  onStop: () => void;
}

export function MicButton({ supported, listening, onStart, onStop }: Props) {
  if (!supported) {
    return (
      <span className="text-sm text-foreground/50">
        Voice input isn&apos;t available in this browser. Try Chrome, Edge or Safari.
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={listening ? onStop : onStart}
      aria-pressed={listening}
      className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
        listening
          ? "border-red-500 bg-red-500 text-white"
          : "border-foreground/20 hover:border-foreground/40"
      }`}
    >
      <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2}>
        {listening ? (
          <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
        ) : (
          <>
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" strokeLinecap="round" />
          </>
        )}
      </svg>
      {listening ? "Stop" : "Speak"}
    </button>
  );
}
