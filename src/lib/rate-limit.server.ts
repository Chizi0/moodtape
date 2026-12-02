import "server-only";
import { NextResponse } from "next/server";
import type { AuthCheck } from "./auth.server";
import { decide, limitFor, limitMessage, startOfUtcDay, type UsageKind } from "./rate-limit";
import { serverSupabase } from "./supabase/server";

/**
 * Enforce the user's limit for `kind` and record this use. Returns a response to send
 * back when the request must stop (over the limit, or the limit can't be checked), or
 * null to carry on. Fails closed: if usage can't be counted, the paid feature doesn't run.
 * In local-only mode (no accounts) there's no one to limit, so it always carries on.
 */
export async function enforceLimit(auth: Extract<AuthCheck, { ok: true }>, kind: UsageKind): Promise<NextResponse | null> {
  if (!auth.userId) return null;
  const supabase = await serverSupabase();
  if (!supabase) return null;

  const now = new Date();
  const limit = limitFor(kind, process.env);
  const count = (since: Date) =>
    supabase
      .from("usage_events")
      .select("id", { count: "exact", head: true })
      .eq("kind", kind)
      .gte("created_at", since.toISOString());

  const [day, minute] = await Promise.all([count(startOfUtcDay(now)), count(new Date(now.getTime() - 60_000))]);
  if (day.error || minute.error) {
    console.error("[limits] couldn't count usage", day.error?.message ?? minute.error?.message);
    return NextResponse.json(
      { error: "Usage limits couldn't be checked right now, so this was paused. Try again shortly.", code: "limits_unavailable" },
      { status: 503 },
    );
  }

  const decision = decide(limit, { today: day.count ?? 0, lastMinute: minute.count ?? 0 });
  if (!decision.allowed) {
    return NextResponse.json(
      { error: limitMessage(kind, decision.window, limit), code: "rate_limited" },
      { status: 429, headers: { "Retry-After": decision.window === "minute" ? "60" : "3600" } },
    );
  }

  const { error } = await supabase.from("usage_events").insert({ kind });
  if (error) {
    console.error("[limits] couldn't record usage", error.message);
    return NextResponse.json(
      { error: "Usage limits couldn't be checked right now, so this was paused. Try again shortly.", code: "limits_unavailable" },
      { status: 503 },
    );
  }
  return null;
}
