import { describe, expect, it } from "vitest";
import { cleanPlaylist, fitSummary, MAX_TRACKS, PlaylistSchema, searchUrl, type PlaylistOutput, type Track } from "./playlist";

function tracks(n: number, stage: Track["stage"] = "middle", prefix = "Song"): Track[] {
  return Array.from({ length: n }, (_, i) => ({ title: `${prefix} ${i}`, artist: `Artist ${prefix} ${i}`, stage }));
}

function playlist(t: Track[]): PlaylistOutput {
  return { title: " Floor Time ", description: " For a long day. ", tracks: t };
}

describe("cleanPlaylist", () => {
  it("trims text and keeps a valid playlist", () => {
    const result = cleanPlaylist(playlist(tracks(12)));
    expect(result?.title).toBe("Floor Time");
    expect(result?.description).toBe("For a long day.");
    expect(result?.tracks).toHaveLength(12);
  });

  it("drops duplicates, ignoring case, accents and bracketed versions", () => {
    const dupes: Track[] = [
      { title: "Café Song", artist: "Beyoncé", stage: "start" },
      { title: "cafe song (Remastered 2011)", artist: "BEYONCE", stage: "start" },
    ];
    const result = cleanPlaylist(playlist([...dupes, ...tracks(10)]));
    expect(result?.tracks.filter((t) => t.artist.toLowerCase().startsWith("bey"))).toHaveLength(1);
  });

  it("allows at most two songs per artist", () => {
    const same: Track[] = [1, 2, 3].map((i) => ({ title: `Hit ${i}`, artist: "Same Band", stage: "middle" }));
    const result = cleanPlaylist(playlist([...same, ...tracks(10)]));
    expect(result?.tracks.filter((t) => t.artist === "Same Band")).toHaveLength(2);
  });

  it("orders by stage and keeps order within a stage", () => {
    const mixed = [...tracks(4, "end", "E"), ...tracks(4, "start", "S"), ...tracks(4, "middle", "M")];
    const result = cleanPlaylist(playlist(mixed))!;
    expect(result.tracks.map((t) => t.stage)).toEqual([
      ...Array(4).fill("start"),
      ...Array(4).fill("middle"),
      ...Array(4).fill("end"),
    ]);
    expect(result.tracks[0].title).toBe("S 0");
  });

  it("drops blank tracks, caps the length, and rejects playlists that are too short", () => {
    const blanks: Track[] = [{ title: " ", artist: "X", stage: "start" }];
    expect(cleanPlaylist(playlist([...blanks, ...tracks(9)]))).toBeNull();
    expect(cleanPlaylist(playlist(tracks(40)))?.tracks).toHaveLength(MAX_TRACKS);
  });

  it("falls back to a default title", () => {
    expect(cleanPlaylist({ ...playlist(tracks(10)), title: "  " })?.title).toBe("Your Moodtape");
  });
});

describe("PlaylistSchema", () => {
  const base = {
    title: "T",
    description: "D",
    tracks: [{ title: "S", artist: "A", stage: "start" }],
    createdAt: "2026-12-01T00:00:00.000Z",
  };
  const spotify = { id: "abc", added: 1, missing: [], savedAt: "2026-12-01T00:00:00.000Z" };

  it("keeps a real Spotify playlist link", () => {
    const parsed = PlaylistSchema.parse({ ...base, spotify: { ...spotify, url: "https://open.spotify.com/playlist/abc123" } });
    expect(parsed.spotify?.url).toBe("https://open.spotify.com/playlist/abc123");
  });

  it("drops any other link but keeps the playlist", () => {
    for (const url of ["javascript:alert(1)", "https://evil.example/playlist/x", "https://open.spotify.com.evil.example/playlist/x"]) {
      const parsed = PlaylistSchema.parse({ ...base, spotify: { ...spotify, url } });
      expect(parsed.spotify).toBeUndefined();
      expect(parsed.tracks).toHaveLength(1);
    }
  });
});

describe("searchUrl", () => {
  const track = { title: "Here Comes the Sun", artist: "The Beatles" };

  it("builds an encoded search link for each platform", () => {
    expect(searchUrl("spotify", track)).toBe("https://open.spotify.com/search/Here%20Comes%20the%20Sun%20The%20Beatles");
    expect(searchUrl("apple", track)).toBe("https://music.apple.com/search?term=Here%20Comes%20the%20Sun%20The%20Beatles");
    expect(searchUrl("youtube", track)).toBe("https://music.youtube.com/search?q=Here%20Comes%20the%20Sun%20The%20Beatles");
  });

  it("encodes characters that would break a URL", () => {
    expect(searchUrl("youtube", { title: "A&B?", artist: "C/D #1" })).toBe(
      "https://music.youtube.com/search?q=A%26B%3F%20C%2FD%20%231",
    );
  });
});

describe("feedback", () => {
  const base = {
    title: "T",
    description: "D",
    tracks: [{ title: "S", artist: "A", stage: "start" as const }],
    createdAt: "2026-12-01T00:00:00.000Z",
  };

  it("keeps valid feedback and drops malformed feedback without losing the playlist", () => {
    expect(PlaylistSchema.parse({ ...base, feedback: { fit: "yes", at: "x" } }).feedback).toEqual({ fit: "yes", at: "x" });
    const bad = PlaylistSchema.parse({ ...base, feedback: { fit: "maybe" } });
    expect(bad.feedback).toBeUndefined();
    expect(bad.tracks).toHaveLength(1);
  });

  it("summarises how many rated playlists fit", () => {
    const yes = { ...base, feedback: { fit: "yes" as const, at: "x" } };
    const no = { ...base, feedback: { fit: "no" as const, at: "x" } };
    expect(fitSummary([yes, no, yes, base, undefined])).toEqual({ made: 4, rated: 3, fit: 2 });
    expect(fitSummary([])).toEqual({ made: 0, rated: 0, fit: 0 });
  });
});
