import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/auth.server";
import {
  clearLoginState,
  exchangeCode,
  readLoginState,
  spotifyConfig,
  SpotifyError,
  writeSession,
} from "@/lib/spotify.server";

/** Spotify sends the user back here after they approve (or cancel) the connection. */
export async function GET(request: NextRequest) {
  let saved;
  try {
    saved = readLoginState(request);
  } catch {
    return NextResponse.redirect(new URL("/journal?spotify=not_configured", request.url));
  }

  const returnTo = saved?.returnTo ?? "/journal";
  const back = (status: string) => {
    const url = new URL(returnTo, new URL(spotifyConfig().redirectUri).origin);
    url.searchParams.set("spotify", status);
    const response = NextResponse.redirect(url);
    clearLoginState(response);
    return response;
  };

  const params = request.nextUrl.searchParams;
  if (!saved || params.get("state") !== saved.state) return back("state");
  // Only the Moodtape account that started connecting may finish.
  const auth = await requireUser();
  if (!auth.ok || auth.userId !== (saved.ownerId ?? null)) return back("state");
  if (params.get("error")) return back("denied");
  const code = params.get("code");
  if (!code) return back("denied");

  try {
    const session = await exchangeCode(code, auth.userId);
    const response = back("connected");
    writeSession(response, session);
    return response;
  } catch (error) {
    console.error("[spotify] token exchange failed", error instanceof SpotifyError ? error.cause : error);
    return back("token");
  }
}
