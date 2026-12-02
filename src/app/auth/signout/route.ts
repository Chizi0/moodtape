import { NextResponse } from "next/server";
import { clearSession as clearSpotifySession } from "@/lib/spotify.server";
import { serverSupabase } from "@/lib/supabase/server";

/** Signs out this browser only (other devices stay signed in), and disconnects Spotify here. */
export async function POST() {
  const supabase = await serverSupabase();
  await supabase?.auth.signOut({ scope: "local" });
  const response = NextResponse.json({ signedOut: true });
  clearSpotifySession(response);
  return response;
}
