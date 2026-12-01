import { NextResponse } from "next/server";
import { z } from "zod";
import { readJson } from "@/lib/api.server";
import { requestOrigin } from "@/lib/auth.server";
import { safeReturnTo } from "@/lib/spotify-match";
import { isEmailAllowed } from "@/lib/supabase/config";
import { serverSupabase } from "@/lib/supabase/server";

const BodySchema = z.object({
  email: z.email().max(320),
  next: z.string().max(500).optional(),
});

/** Emails a sign-in link. Runs on the server so ALLOWED_EMAILS is enforced before anything is sent. */
export async function POST(request: Request) {
  const body = await readJson(request, BodySchema);
  if ("response" in body) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });

  const supabase = await serverSupabase();
  if (!supabase) return NextResponse.json({ error: "Sign-in isn't set up yet." }, { status: 503 });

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
