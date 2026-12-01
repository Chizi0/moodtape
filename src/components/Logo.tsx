import Link from "next/link";

const STRIPES = ["bg-mood-energized", "bg-mood-content", "bg-mood-tense", "bg-mood-low"];

/** The Moodtape wordmark: the name beside a little "tape" of the four mood colors. */
export function Logo({ size = "sm", href = "/" }: { size?: "sm" | "lg"; href?: string | null }) {
  const mark = (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className={`flex overflow-hidden rounded-full ${size === "lg" ? "h-3 w-12" : "h-2 w-7"}`}>
        {STRIPES.map((color) => (
          <span key={color} className={`flex-1 ${color}`} />
        ))}
      </span>
      <span className={`font-semibold tracking-tight ${size === "lg" ? "text-4xl sm:text-5xl" : ""}`}>Moodtape</span>
    </span>
  );
  return href ? <Link href={href}>{mark}</Link> : mark;
}
