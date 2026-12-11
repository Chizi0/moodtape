/**
 * Matching AI-suggested songs to Spotify search results. Pure functions, no network.
 */

export interface SongRef {
  title: string;
  artist: string;
}

export interface SpotifyCandidate {
  uri: string;
  name: string;
  artists: string[];
}

function base(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[’']/g, "");
}

function squash(s: string): string {
  return s.replace(/[^a-z0-9]+/g, " ").trim();
}

/** "Here Comes the Sun - Remastered 2009 (feat. X)" → "here comes the sun" */
export function normalizeTitle(title: string): string {
  return squash(
    base(title)
      .replace(/\(.*?\)|\[.*?\]/g, " ")
      .replace(/\s[-–—]\s.*$/, " ")
      .replace(/\b(feat|ft|featuring)\b.*$/, " "),
  );
}

export function normalizeArtist(artist: string): string {
  return squash(base(artist).replace(/^the\s+/, ""));
}

/** Split "Wizkid feat. Tems", "Calvin Harris & Dua Lipa", "A, B x C" into individual names. */
export function splitArtists(artist: string): string[] {
  return artist
    .split(/,|\s&\s|\sand\s|\sx\s|\swith\s|\bfeat\.?\s|\bft\.?\s|\bfeaturing\s/i)
    .map(normalizeArtist)
    .filter(Boolean);
}

export function titlesMatch(wanted: string, found: string): boolean {
  const a = normalizeTitle(wanted);
  const b = normalizeTitle(found);
  if (!a || !b) return false;
  if (a === b) return true;
  // Allow one to extend the other, e.g. "Bloodstream" vs "Bloodstream Stripped".
  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  return shorter.length >= 4 && longer.startsWith(`${shorter} `);
}

export function artistsMatch(wanted: string, found: string[]): boolean {
  const wantedNames = new Set([normalizeArtist(wanted), ...splitArtists(wanted)]);
  return found.some((name) => {
    const n = normalizeArtist(name);
    return wantedNames.has(n) || splitArtists(name).some((part) => wantedNames.has(part));
  });
}

const VARIANT_WORDS =
  /\b(live|remix|mix|acoustic|demo|karaoke|instrumental|cover|sped up|slowed|reverb|edit|version|session|stripped|piano)\b/;

/** Words like "live" or "remix" in `name` that the wanted title doesn't ask for. */
export function isUnwantedVariant(wantedTitle: string, name: string): boolean {
  const variant = base(name).match(VARIANT_WORDS)?.[0];
  return variant !== undefined && !base(wantedTitle).includes(variant);
}

/**
 * The best candidate whose title and artist both match, or null. Prefers the original
 * recording over live/remix/acoustic versions unless the wanted title names one;
 * otherwise keeps Spotify's relevance order.
 */
export function pickBestMatch(song: SongRef, candidates: SpotifyCandidate[]): SpotifyCandidate | null {
  const matches = candidates.filter((c) => titlesMatch(song.title, c.name) && artistsMatch(song.artist, c.artists));
  return matches.find((c) => !isUnwantedVariant(song.title, c.name)) ?? matches[0] ?? null;
}

/**
 * Find a song using a search function: a precise field search first, then a broader one
 * if that found nothing or only a live/remix version. Shared by the app and the
 * matching-accuracy test, so both use exactly the same steps.
 */
export async function findTrackWith(
  search: (query: string) => Promise<SpotifyCandidate[]>,
  song: SongRef,
): Promise<SpotifyCandidate | null> {
  const precise = await search(`track:${filterText(song.title)} artist:${filterText(song.artist)}`);
  const match = pickBestMatch(song, precise);
  if (match && !isUnwantedVariant(song.title, match.name)) return match;
  const broad = await search(`${filterText(song.title)} ${filterText(song.artist)}`);
  return pickBestMatch(song, [...precise, ...broad]);
}

/** Text safe to use inside a Spotify field filter like track:… artist:… */
export function filterText(s: string): string {
  return s.replace(/["':]/g, " ").replace(/\s+/g, " ").trim();
}

/** Run `fn` over `items` with at most `limit` running at once, keeping order. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** Only allow same-site relative paths as post-login destinations. */
export function safeReturnTo(value: string | null | undefined, fallback = "/journal"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
