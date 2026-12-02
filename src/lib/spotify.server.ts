import "server-only";
/**
 * Server-only Spotify integration: OAuth (authorization code flow), sealed session
 * cookies, and the few Web API calls Moodtape needs.
 *
 * Endpoints follow Spotify's February 2026 Web API changes:
 *   create playlist  POST /v1/me/playlists
 *   add songs        POST /v1/playlists/{id}/items
 *   search           GET  /v1/search (limit ≤ 10 in development mode)
 */
import type { NextRequest, NextResponse } from "next/server";
import { seal, unseal } from "./seal.server";
import { filterText, isUnwantedVariant, pickBestMatch, type SongRef, type SpotifyCandidate } from "./spotify-match";

const ACCOUNTS = "https://accounts.spotify.com";
const API = "https://api.spotify.com/v1";
const SCOPES = "playlist-modify-private playlist-modify-public";

const SESSION_COOKIE = "mt_spotify";
const STATE_COOKIE = "mt_spotify_state";
const SESSION_MAX_AGE = 60 * 60 * 24 * 60; // 60 days; refresh tokens keep it alive
const STATE_MAX_AGE = 60 * 10;

export type SpotifyErrorCode = "not_configured" | "not_connected" | "forbidden" | "rate_limited" | "upstream";

const STATUS: Record<SpotifyErrorCode, number> = {
  not_configured: 503,
  not_connected: 401,
  forbidden: 403,
  rate_limited: 429,
  upstream: 502,
};

const MESSAGES: Record<SpotifyErrorCode, string> = {
  not_configured:
    "Spotify isn't set up. Check SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REDIRECT_URI and SESSION_SECRET in .env.local.",
  not_connected: "Your Spotify connection has expired. Connect Spotify again.",
  forbidden:
    "Spotify refused access. While the Spotify app is in development mode, its owner needs Spotify Premium, and every user (including the owner) must be added under User Management in the Spotify dashboard.",
  rate_limited: "Spotify is limiting requests right now. Wait a minute and try again.",
  upstream: "Couldn't reach Spotify. Try again.",
};

export class SpotifyError extends Error {
  readonly status: number;
  constructor(
    readonly code: SpotifyErrorCode,
    options?: { cause?: unknown },
  ) {
    super(MESSAGES[code], options);
    this.name = "SpotifyError";
    this.status = STATUS[code];
  }
}

/* ---------- Config ---------- */

interface Config {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  sessionSecret: string;
}

export function spotifyConfig(): Config {
  const {
    SPOTIFY_CLIENT_ID: clientId,
    SPOTIFY_CLIENT_SECRET: clientSecret,
    SPOTIFY_REDIRECT_URI: redirectUri,
    SESSION_SECRET: sessionSecret,
  } = process.env;
  if (!clientId || !clientSecret || !redirectUri || !sessionSecret || sessionSecret.length < 32) {
    throw new SpotifyError("not_configured");
  }
  return { clientId, clientSecret, redirectUri, sessionSecret };
}

/* ---------- Cookies ---------- */

interface Session {
  accessToken: string;
  refreshToken: string;
  /** Epoch ms when the access token expires. */
  expiresAt: number;
  /**
   * The Moodtape account that connected this Spotify account (null in local-only mode).
   * The connection only works for that account, so someone else signing in on the same
   * browser can't use it.
   */
  ownerId: string | null;
}

export interface LoginState {
  state: string;
  returnTo: string;
  ownerId: string | null;
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export function readSession(request: NextRequest): Session | null {
  return unseal<Session>(request.cookies.get(SESSION_COOKIE)?.value, spotifyConfig().sessionSecret);
}

export function writeSession(response: NextResponse, session: Session) {
  response.cookies.set(SESSION_COOKIE, seal(session, spotifyConfig().sessionSecret), cookieOptions(SESSION_MAX_AGE));
}

export function clearSession(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", cookieOptions(0));
}

export function readLoginState(request: NextRequest): LoginState | null {
  return unseal<LoginState>(request.cookies.get(STATE_COOKIE)?.value, spotifyConfig().sessionSecret);
}

export function writeLoginState(response: NextResponse, state: LoginState) {
  response.cookies.set(STATE_COOKIE, seal(state, spotifyConfig().sessionSecret), cookieOptions(STATE_MAX_AGE));
}

export function clearLoginState(response: NextResponse) {
  response.cookies.set(STATE_COOKIE, "", cookieOptions(0));
}

/* ---------- OAuth ---------- */

export function authorizeUrl(state: string): string {
  const { clientId, redirectUri } = spotifyConfig();
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: redirectUri,
    scope: SCOPES,
    state,
  });
  return `${ACCOUNTS}/authorize?${params}`;
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

async function tokenRequest(params: URLSearchParams): Promise<TokenResponse> {
  const { clientId, clientSecret } = spotifyConfig();
  let res: Response;
  try {
    res = await fetch(`${ACCOUNTS}/api/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params,
      cache: "no-store",
    });
  } catch (cause) {
    throw new SpotifyError("upstream", { cause });
  }
  if (res.status === 400 || res.status === 401) {
    // Bad/expired code or revoked refresh token.
    throw new SpotifyError("not_connected", { cause: await res.text().catch(() => "") });
  }
  if (!res.ok) throw new SpotifyError("upstream", { cause: `token ${res.status}` });
  return (await res.json()) as TokenResponse;
}

function toSession(token: TokenResponse, ownerId: string | null, previousRefreshToken?: string): Session {
  const refreshToken = token.refresh_token ?? previousRefreshToken;
  if (!refreshToken) throw new SpotifyError("upstream", { cause: "no refresh token" });
  return {
    accessToken: token.access_token,
    refreshToken,
    // Refresh a minute early to avoid using a token as it expires.
    expiresAt: Date.now() + (token.expires_in - 60) * 1000,
    ownerId,
  };
}

export async function exchangeCode(code: string, ownerId: string | null): Promise<Session> {
  const { redirectUri } = spotifyConfig();
  return toSession(
    await tokenRequest(new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri })),
    ownerId,
  );
}

/** The connection, if there is one and it belongs to this Moodtape user. */
export function readOwnSession(request: NextRequest, userId: string | null): Session | null {
  const session = readSession(request);
  return session && (session.ownerId ?? null) === userId ? session : null;
}

/**
 * A usable session for this request and user, refreshed if expired.
 * `refreshed` means the cookie must be rewritten.
 */
export async function freshSession(
  request: NextRequest,
  userId: string | null,
): Promise<{ session: Session; refreshed: boolean }> {
  const session = readOwnSession(request, userId);
  if (!session) throw new SpotifyError("not_connected");
  if (Date.now() < session.expiresAt) return { session, refreshed: false };
  const token = await tokenRequest(
    new URLSearchParams({ grant_type: "refresh_token", refresh_token: session.refreshToken }),
  );
  return { session: toSession(token, userId, session.refreshToken), refreshed: true };
}

/* ---------- Web API ---------- */

interface SearchResponse {
  tracks?: { items: { uri: string; name: string; artists: { name: string }[] }[] };
}

interface PlaylistResponse {
  id: string;
  external_urls?: { spotify?: string };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class SpotifyClient {
  constructor(
    private readonly accessToken: string,
    private readonly signal?: AbortSignal,
  ) {}

  private async request<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${API}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          ...(init.body ? { "Content-Type": "application/json" } : {}),
        },
        signal: this.signal,
        cache: "no-store",
      });
    } catch (cause) {
      throw new SpotifyError("upstream", { cause });
    }

    if (res.status === 429) {
      const wait = Number(res.headers.get("retry-after") ?? "0");
      if (!retried && wait > 0 && wait <= 5) {
        await sleep(wait * 1000);
        return this.request<T>(path, init, true);
      }
      throw new SpotifyError("rate_limited");
    }
    if (res.status === 401) throw new SpotifyError("not_connected");
    if (res.status === 403) throw new SpotifyError("forbidden", { cause: await res.text().catch(() => "") });
    if (!res.ok) throw new SpotifyError("upstream", { cause: `${path} ${res.status} ${await res.text().catch(() => "")}` });
    return (await res.json()) as T;
  }

  private async search(q: string): Promise<SpotifyCandidate[]> {
    const params = new URLSearchParams({ q, type: "track", limit: "5" });
    const data = await this.request<SearchResponse>(`/search?${params}`);
    return (data.tracks?.items ?? []).map((t) => ({
      uri: t.uri,
      name: t.name,
      artists: t.artists.map((a) => a.name),
    }));
  }

  /**
   * Find a song on Spotify: a precise field search first, then a broader one if that
   * found nothing or only a live/remix version.
   */
  async findTrack(song: SongRef): Promise<SpotifyCandidate | null> {
    const precise = await this.search(`track:${filterText(song.title)} artist:${filterText(song.artist)}`);
    const match = pickBestMatch(song, precise);
    if (match && !isUnwantedVariant(song.title, match.name)) return match;
    const broad = await this.search(`${filterText(song.title)} ${filterText(song.artist)}`);
    return pickBestMatch(song, [...precise, ...broad]);
  }

  async createPlaylist(name: string, description: string): Promise<{ id: string; url: string }> {
    const data = await this.request<PlaylistResponse>("/me/playlists", {
      method: "POST",
      body: JSON.stringify({ name: name.slice(0, 100), description: description.slice(0, 300), public: false }),
    });
    return { id: data.id, url: data.external_urls?.spotify ?? `https://open.spotify.com/playlist/${data.id}` };
  }

  async addItems(playlistId: string, uris: string[]): Promise<void> {
    // Spotify accepts up to 100 items per request.
    for (let i = 0; i < uris.length; i += 100) {
      await this.request(`/playlists/${encodeURIComponent(playlistId)}/items`, {
        method: "POST",
        body: JSON.stringify({ uris: uris.slice(i, i + 100) }),
      });
    }
  }
}
