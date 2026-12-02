import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/auth.server";
import { readOwnSession, SpotifyError } from "@/lib/spotify.server";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireUser();
    const connected = auth.ok && readOwnSession(request, auth.userId) !== null;
    return NextResponse.json({ configured: true, connected });
  } catch (error) {
    if (error instanceof SpotifyError && error.code === "not_configured") {
      return NextResponse.json({ configured: false, connected: false });
    }
    throw error;
  }
}
