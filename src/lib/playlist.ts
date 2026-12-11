/**
 * Playlist shapes and helpers, shared by the playlist screen and API route.
 * Safe to import on both client and server.
 */
import { z } from "zod";
import { CheckInSchema } from "./checkin";
import { MAX_ENTRY_LENGTH } from "./checkin";

export const MIN_TRACKS = 10;
export const MAX_TRACKS = 25;
/** No artist appears more than this many times in one playlist. */
export const MAX_PER_ARTIST = 2;
export const MAX_PREFERENCES_LENGTH = 300;

/** Where a song sits on the mood journey: meeting you where you are, moving, or arriving. */
export const STAGES = ["start", "middle", "end"] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_INFO: Record<Stage, { title: string }> = {
  start: { title: "Where you are" },
  middle: { title: "On the way" },
  end: { title: "Where you're headed" },
};

const TrackSchema = z.object({
  title: z.string(),
  artist: z.string(),
  stage: z.enum(STAGES),
});
export type Track = z.infer<typeof TrackSchema>;

/** What Claude returns (validated by structured outputs). */
export const PlaylistOutputSchema = z.object({
  title: z.string(),
  description: z.string(),
  tracks: z.array(TrackSchema),
});
export type PlaylistOutput = z.infer<typeof PlaylistOutputSchema>;

export const PlaylistRequestSchema = z.object({
  entryText: z.string().trim().min(1).max(MAX_ENTRY_LENGTH),
  checkIn: CheckInSchema,
  preferences: z.string().trim().max(MAX_PREFERENCES_LENGTH).optional(),
});
export type PlaylistRequest = z.infer<typeof PlaylistRequestSchema>;

/** A copy of the playlist saved in the user's Spotify account. */
export const SpotifySaveSchema = z.object({
  id: z.string(),
  // Only ever a link to a Spotify playlist, since it's shown as a clickable link.
  url: z.string().regex(/^https:\/\/open\.spotify\.com\/playlist\/[A-Za-z0-9]+(\?.*)?$/),
  added: z.number(),
  missing: z.array(z.object({ title: z.string(), artist: z.string() })),
  savedAt: z.string(),
});
export type SpotifySave = z.infer<typeof SpotifySaveSchema>;

/** The listener's answer to "Did this playlist fit how you wanted to feel?" */
export const FeedbackSchema = z.object({
  fit: z.enum(["yes", "no"]),
  at: z.string(),
});
export type Feedback = z.infer<typeof FeedbackSchema>;

/** What gets saved on the entry. */
export const PlaylistSchema = PlaylistOutputSchema.extend({
  preferences: z.string().optional(),
  createdAt: z.string(),
  // An unusable Spotify record is dropped on its own; the playlist itself is kept.
  spotify: SpotifySaveSchema.optional().catch(undefined),
  /** Set on an entry's playlist once it's saved to the library: the library item's id. */
  savedId: z.string().optional(),
  feedback: FeedbackSchema.optional().catch(undefined),
});
export type Playlist = z.infer<typeof PlaylistSchema>;

function key(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\(.*?\)|\[.*?\]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Tidy a model-generated playlist: trim text, drop blanks and duplicates, limit
 * repeats of one artist, keep the stages in journey order, and cap the length.
 * Returns null if too few usable tracks remain.
 */
export function cleanPlaylist(output: PlaylistOutput): PlaylistOutput | null {
  const seen = new Set<string>();
  const perArtist = new Map<string, number>();
  const tracks: Track[] = [];

  for (const raw of output.tracks) {
    const title = raw.title.trim();
    const artist = raw.artist.trim();
    if (!title || !artist) continue;

    const songKey = `${key(title)}|${key(artist)}`;
    if (seen.has(songKey)) continue;
    const artistKey = key(artist);
    const count = perArtist.get(artistKey) ?? 0;
    if (count >= MAX_PER_ARTIST) continue;

    seen.add(songKey);
    perArtist.set(artistKey, count + 1);
    tracks.push({ title, artist, stage: raw.stage });
  }

  // Stable sort keeps the model's order within each stage.
  const order = (s: Stage) => STAGES.indexOf(s);
  tracks.sort((a, b) => order(a.stage) - order(b.stage));

  if (tracks.length < MIN_TRACKS) return null;
  return {
    title: output.title.trim() || "Your Moodtape",
    description: output.description.trim(),
    tracks: tracks.slice(0, MAX_TRACKS),
  };
}

/** How well playlists have fit, from the listener's own ratings. */
export function fitSummary(playlists: readonly (Playlist | undefined)[]): { made: number; rated: number; fit: number } {
  const made = playlists.filter(Boolean) as Playlist[];
  const rated = made.filter((p) => p.feedback);
  return { made: made.length, rated: rated.length, fit: rated.filter((p) => p.feedback?.fit === "yes").length };
}

/* ---------- Streaming platforms ---------- */

export const PLATFORMS = ["spotify", "apple", "youtube"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const PLATFORM_INFO: Record<Platform, { name: string }> = {
  spotify: { name: "Spotify" },
  apple: { name: "Apple Music" },
  youtube: { name: "YouTube Music" },
};

/** A link that searches for this song on the chosen platform. */
export function searchUrl(platform: Platform, track: Pick<Track, "title" | "artist">): string {
  const q = encodeURIComponent(`${track.title} ${track.artist}`);
  switch (platform) {
    case "spotify":
      return `https://open.spotify.com/search/${q}`;
    case "apple":
      return `https://music.apple.com/search?term=${q}`;
    case "youtube":
      return `https://music.youtube.com/search?q=${q}`;
  }
}
