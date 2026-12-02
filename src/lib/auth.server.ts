import "server-only";
import { NextResponse } from "next/server";
import { supabaseConfig } from "./supabase/config";
import { serverSupabase } from "./supabase/server";

export type AuthCheck = { ok: true; userId: string | null } | { ok: false; response: NextResponse };

/**
 * Guard for API routes that spend money (Claude, Spotify). With accounts configured,
 * the caller must be signed in (and on ALLOWED_EMAILS, if set). Without accounts, it's
 * allowed in development only, so a deployed app is never left open.
 */
export async function requireUser(): Promise<AuthCheck> {
  if (!supabaseConfig()) {
    if (process.env.NODE_ENV === "production") {
      return deny(503, "not_configured", "Sign-in isn't set up on this server yet.");
    }
    return { ok: true, userId: null };
  }

  const supabase = await serverSupabase();
  const { data } = (await supabase?.auth.getClaims()) ?? { data: null };
  const claims = data?.claims;
  if (!claims?.sub) return deny(401, "not_signed_in", "Sign in to use this.");
  if (!isEmailAllowed(typeof claims.email === "string" ? claims.email : null)) {
    return deny(403, "not_allowed", "This Moodtape is private, and your account isn't on its list.");
  }
  return { ok: true, userId: claims.sub };
}

function deny(status: number, code: string, error: string): AuthCheck {
  return { ok: false, response: NextResponse.json({ error, code }, { status }) };
}

/** The origin the browser used (e.g. http://127.0.0.1:3000 or https://moodtape.vercel.app). */
export function requestOrigin(request: Request): string {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return new URL(request.url).origin;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  const proto = request.headers.get("x-forwarded-proto") ?? (local ? "http" : "https");
  return `${proto}://${host}`;
}

/** Emails allowed to sign in, from ALLOWED_EMAILS (comma-separated). Empty means anyone. */
export function allowedEmails(): string[] {
  return (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isEmailAllowed(email: string | undefined | null): boolean {
  const allowed = allowedEmails();
  return allowed.length === 0 || (!!email && allowed.includes(email.trim().toLowerCase()));
}
