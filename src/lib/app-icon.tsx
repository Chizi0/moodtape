import { ImageResponse } from "next/og";

/** The four mood colors, as in the wordmark's "tape". */
const STRIPES = ["#fb923c", "#4ade80", "#f87171", "#60a5fa"];
const BACKGROUND = "#18181b";

/**
 * The app icon: the mood tape on a charcoal square. Drawn as an image at build time,
 * so there are no binary icon files to keep in sync. Everything sits inside the
 * central 60%, which keeps it clear of the corners Android masks off.
 */
export function appIcon(size: number): ImageResponse {
  const tapeWidth = Math.round(size * 0.6);
  const tapeHeight = Math.round(size * 0.24);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: BACKGROUND,
        }}
      >
        <div
          style={{
            display: "flex",
            width: tapeWidth,
            height: tapeHeight,
            borderRadius: tapeHeight / 2,
            // One gradient with hard stops, so the stripes meet without seams.
            background: `linear-gradient(90deg, ${STRIPES.map(
              (color, i) => `${color} ${i * 25}%, ${color} ${(i + 1) * 25}%`,
            ).join(", ")})`,
          }}
        />
      </div>
    ),
    { width: size, height: size },
  );
}
