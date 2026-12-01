import { NextResponse } from "next/server";
import { z } from "zod";
import { readJson } from "@/lib/api.server";
import { requestOrigin } from "@/lib/auth.server";
import { safeReturnTo } from "@/lib/spotify-match";
import { createClient } from "@supabase/supabase-js";
import { isEmailAllowed, supabaseConfig } from "@/lib/supabase/config";

const BodySchema = z.object({
  email: z.email().max(320),
  next: z.string().max(500).optional(),
});

/**
 * Emails a sign-in link. Runs on the server so ALLOWED_EMAILS is enforced before anything is sent.
 *
 * The link uses Supabase's "implicit" flow, so it works in whichever browser or installed app
 * opens it (the default PKCE flow only works in the browser that asked for it, which breaks when
 * an email app or a home-screen app opens the link). This client only sends the email; it keeps
 * no session.
 */
export async function POST(request: Request) {
  const body = await readJson(request, BodySchema);
  if ("response" in body) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });

  const config = supabaseConfig();
  if (!config) return NextResponse.json({ error: "Sign-in isn't set up yet." }, { status: 503 });
  const supabase = createClient(config.url, config.key, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const email = body.data.email.trim().toLowerCase();
  if (!isEmailAllowed(email)) {
    return NextResponse.json({ error: "This Moodtape is private, and that email isn't on its list." }, { status: 403 });
  }

  const callback = new URL("/auth/callback", requestOrigin(request));
  callback.searchParams.set("next", safeReturnTo(body.data.next, "/journal"));

  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: callback.toString() } });
  if (error) {
    const rateLimited = error.status === 429 || /rate|limit|seconds/i.test(error.message);
    console.error("[auth] signInWithOtp failed", error.status, error.message);
    return NextResponse.json(
      {
        error: rateLimited
          ? "Too many sign-in emails were requested. Wait a minute and try again."
          : "Couldn't send the sign-in email. Try again.",
      },
      { status: rateLimited ? 429 : 502 },
    );
  }
  return NextResponse.json({ sent: true });
}
