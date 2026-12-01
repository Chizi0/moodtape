import { NextResponse, type NextRequest } from "next/server";
import { readSession, SpotifyError } from "@/lib/spotify.server";

export function GET(request: NextRequest) {
  try {
    return NextResponse.json({ configured: true, connected: readSession(request) !== null });
  } catch (error) {
    if (error instanceof SpotifyError && error.code === "not_configured") {
      return NextResponse.json({ configured: false, connected: false });
    }
    throw error;
  }
}
