import { NextResponse } from "next/server";
import { serverSupabase } from "@/lib/supabase/server";

/** Signs out this browser only (other devices stay signed in). */
export async function POST() {
  const supabase = await serverSupabase();
  await supabase?.auth.signOut({ scope: "local" });
  return NextResponse.json({ signedOut: true });
}
