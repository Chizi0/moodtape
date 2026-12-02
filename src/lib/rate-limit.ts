/**
 * Per-user usage limits for the features that cost money. Pure logic; the server
 * wrapper (rate-limit.server.ts) does the counting in Supabase.
 */

export type UsageKind = "check_in" | "check_in_result" | "playlist" | "spotify_save";

export interface Limit {
  perMinute: number;
  perDay: number;
}

export const DEFAULT_LIMITS: Record<UsageKind, Limit> = {
  check_in: { perMinute: 5, perDay: 20 },
  // The second half of a check-in: allows a couple of retries per check-in.
  check_in_result: { perMinute: 5, perDay: 40 },
  playlist: { perMinute: 5, perDay: 15 },
  spotify_save: { perMinute: 5, perDay: 15 },
};

const ENV_NAMES: Record<UsageKind, string> = {
  check_in: "LIMIT_CHECK_INS_PER_DAY",
  check_in_result: "LIMIT_CHECK_IN_RESULTS_PER_DAY",
  playlist: "LIMIT_PLAYLISTS_PER_DAY",
  spotify_save: "LIMIT_SPOTIFY_SAVES_PER_DAY",
};

/** The limit for a feature, with the daily number overridable by an environment variable. */
export function limitFor(kind: UsageKind, env: Record<string, string | undefined>): Limit {
  const base = DEFAULT_LIMITS[kind];
  const override = Number(env[ENV_NAMES[kind]]);
  return Number.isInteger(override) && override > 0 ? { ...base, perDay: override } : base;
}

export type LimitDecision = { allowed: true } | { allowed: false; window: "minute" | "day" };

export function decide(limit: Limit, counts: { lastMinute: number; today: number }): LimitDecision {
  if (counts.today >= limit.perDay) return { allowed: false, window: "day" };
  if (counts.lastMinute >= limit.perMinute) return { allowed: false, window: "minute" };
  return { allowed: true };
}

const NAMES: Record<UsageKind, string> = {
  check_in: "check-ins",
  check_in_result: "check-ins",
  playlist: "playlists",
  spotify_save: "Spotify saves",
};

export function limitMessage(kind: UsageKind, window: "minute" | "day", limit: Limit): string {
  return window === "day"
    ? `You've reached today's limit of ${limit.perDay} ${NAMES[kind]}. It resets at midnight UTC.`
    : `That's a lot of ${NAMES[kind]} in a minute. Wait a moment and try again.`;
}

/** Midnight UTC at the start of `now`'s day. */
export function startOfUtcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}
