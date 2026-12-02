import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { authorizeUrl, spotifyConfig, SpotifyError, writeLoginState } from "@/lib/spotify.server";
import { safeReturnTo } from "@/lib/spotify-match";
import { requireUser } from "@/lib/auth.server";

/** Starts Spotify login. Usage: /api/auth/spotify/login?returnTo=/journal/abc/check-in */
export async function GET(request: NextRequest) {
  const returnTo = safeReturnTo(request.nextUrl.searchParams.get("returnTo"));

  const auth = await requireUser();
  if (!auth.ok) {
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(returnTo)}`, request.url));
  }

  let config;
  try {
    config = spotifyConfig();
  } catch (error) {
    const code = error instanceof SpotifyError ? error.code : "upstream";
    return NextResponse.redirect(new URL(`${returnTo}${returnTo.includes("?") ? "&" : "?"}spotify=${code}`, request.url));
  }

  // Cookies are per host, so start on the same host Spotify will send the user back to
  // (e.g. 127.0.0.1 rather than localhost).
  // (nextUrl may report "localhost" in development, so compare the Host header the browser sent.)
  const callback = new URL(config.redirectUri);
  if (request.headers.get("host") !== callback.host) {
    return NextResponse.redirect(new URL(`${request.nextUrl.pathname}${request.nextUrl.search}`, callback.origin));
  }

  const state = randomBytes(16).toString("hex");
  const response = NextResponse.redirect(authorizeUrl(state));
  writeLoginState(response, { state, returnTo, ownerId: auth.userId });
  return response;
}
