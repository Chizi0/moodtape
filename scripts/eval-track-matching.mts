/**
 * Track-matching accuracy test: runs Moodtape's real Spotify matching over a labelled
 * set of songs and reports how many it gets right. Target (from the PRD): ≥95%.
 *
 *   npm run eval:matching
 *
 * Needs SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in .env.local. Uses an app-only
 * Spotify token (no user login), so it never touches anyone's account.
 */
import fs from "node:fs";
import { findTrackWith, normalizeArtist, normalizeTitle, type SpotifyCandidate } from "../src/lib/spotify-match.ts";

interface Case {
  suggested: { title: string; artist: string };
  expect: { title: string; artist: string } | null;
}

const env = Object.fromEntries(
  fs
    .readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((line) => /^[A-Z_]+=/.test(line))
    .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
);
if (!env.SPOTIFY_CLIENT_ID || !env.SPOTIFY_CLIENT_SECRET) {
  console.error("Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in .env.local first.");
  process.exit(1);
}

const { cases } = JSON.parse(fs.readFileSync(new URL("../evals/track-matching.json", import.meta.url), "utf8")) as {
  cases: Case[];
};

const tokenRes = await fetch("https://accounts.spotify.com/api/token", {
  method: "POST",
  headers: {
    Authorization: `Basic ${Buffer.from(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`).toString("base64")}`,
    "Content-Type": "application/x-www-form-urlencoded",
  },
  body: "grant_type=client_credentials",
});
const { access_token: token } = (await tokenRes.json()) as { access_token?: string };
if (!token) {
  console.error(`Couldn't get a Spotify token (HTTP ${tokenRes.status}).`);
  process.exit(1);
}

let searches = 0;
async function search(q: string): Promise<SpotifyCandidate[]> {
  searches++;
  const res = await fetch(`https://api.spotify.com/v1/search?${new URLSearchParams({ q, type: "track", limit: "5" })}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Spotify search failed: HTTP ${res.status}`);
  const data = (await res.json()) as { tracks?: { items: { uri: string; name: string; artists: { name: string }[] }[] } };
  return (data.tracks?.items ?? []).map((t) => ({ uri: t.uri, name: t.name, artists: t.artists.map((a) => a.name) }));
}

function isCorrect(found: SpotifyCandidate | null, expected: Case["expect"]): boolean {
  if (!expected) return found === null;
  if (!found) return false;
  const title = normalizeTitle(found.name);
  const want = normalizeTitle(expected.title);
  return (title === want || title.startsWith(`${want} `)) && found.artists.some((a) => normalizeArtist(a) === normalizeArtist(expected.artist));
}

let correct = 0;
const rows: string[] = [];
for (const c of cases) {
  const found = await findTrackWith(search, c.suggested);
  const ok = isCorrect(found, c.expect);
  if (ok) correct++;
  const got = found ? `${found.name} — ${found.artists.join(", ")}` : "no match";
  const want = c.expect ? `${c.expect.title} — ${c.expect.artist}` : "no match (made-up song)";
  rows.push(`${ok ? "✓" : "✗"} ${c.suggested.title} — ${c.suggested.artist}\n    got: ${got}${ok ? "" : `\n    expected: ${want}`}`);
}

const realSongs = cases.filter((c) => c.expect).length;
const fakes = cases.length - realSongs;
const accuracy = (correct / cases.length) * 100;
console.log(rows.join("\n"));
console.log(
  `\n${correct}/${cases.length} correct (${accuracy.toFixed(1)}%) — ${realSongs} real songs, ${fakes} made-up songs, ${searches} Spotify searches. Target: ≥95%.`,
);
process.exit(accuracy >= 95 ? 0 : 1);
