import { NextResponse } from "next/server";
import { clearSession } from "@/lib/spotify.server";

export function POST() {
  const response = NextResponse.json({ connected: false });
  clearSession(response);
  return response;
}
