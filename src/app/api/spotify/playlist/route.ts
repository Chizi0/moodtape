import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { readJson } from "@/lib/api.server";
import { MAX_TRACKS } from "@/lib/playlist";
import { mapLimit } from "@/lib/spotify-match";
import { clearSession, freshSession, SpotifyClient, SpotifyError, writeSession } from "@/lib/spotify.server";
import { requireUser } from "@/lib/auth.server";
import { enforceLimit } from "@/lib/rate-limit.server";

const RequestSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000),
  tracks: z
    .array(z.object({ title: z.string().trim().min(1).max(300), artist: z.string().trim().min(1).max(300) }))
    .min(1)
    .max(MAX_TRACKS),
});

/** Creates a private playlist in the user's Spotify account with every song that can be found. */
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const body = await readJson(request, RequestSchema);
  if ("response" in body) return body.response;

  const limited = await enforceLimit(auth, "spotify_save");
  if (limited) return limited;
  const { title, description, tracks } = body.data;

  try {
    const { session, refreshed } = await freshSession(request, auth.userId);
    const spotify = new SpotifyClient(session.accessToken, request.signal);

    const matches = await mapLimit(tracks, 4, (track) => spotify.findTrack(track));
    const uris = [...new Set(matches.flatMap((m) => (m ? [m.uri] : [])))];
    const missing = tracks.filter((_, i) => !matches[i]);

    if (!uris.length) {
      return NextResponse.json({ error: "Couldn't find any of these songs on Spotify." }, { status: 422 });
    }

    const playlist = await spotify.createPlaylist(title, `${description} Made with Moodtape.`.trim());
    await spotify.addItems(playlist.id, uris);

    const response = NextResponse.json({ ...playlist, added: uris.length, missing });
    if (refreshed) writeSession(response, session);
    return response;
  } catch (error) {
    if (error instanceof SpotifyError) {
      if (error.status >= 500) console.error(`[spotify] ${error.code}`, error.cause ?? "");
      const response = NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
      if (error.code === "not_connected") clearSession(response);
      return response;
    }
    console.error("[spotify] unexpected error", error);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}
