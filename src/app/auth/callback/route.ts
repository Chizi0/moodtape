import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { requestOrigin } from "@/lib/auth.server";
import { safeReturnTo } from "@/lib/spotify-match";
import { serverSupabase } from "@/lib/supabase/server";

/**
 * Where the sign-in email link lands. Handles the default link (?code=…, which must be
 * opened in the same browser that asked for it) and the token-hash link (?token_hash=…&type=…).
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = requestOrigin(request);
  const next = safeReturnTo(url.searchParams.get("next"), "/journal");
  const fail = (reason: string) => NextResponse.redirect(new URL(`/login?error=${reason}`, origin));

  const supabase = await serverSupabase();
  if (!supabase) return fail("not_configured");

  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error("[auth] code exchange failed", error.message);
      return fail("link");
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) return fail("link");
  } else {
    return fail(url.searchParams.get("error_code") ?? "link");
  }

  return NextResponse.redirect(new URL(next, origin));
}
