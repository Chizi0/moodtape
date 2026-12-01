/**
 * Understanding sign-in links, so a link can be finished in whichever browser or
 * installed app it ends up in — including by pasting it into the sign-in page.
 */

export type SignInLink =
  /** The link from the email, not yet used: verify its token here. */
  | { kind: "token_hash"; tokenHash: string; type: string }
  /** Where Supabase sends you after a link-anywhere sign-in: the session is in the URL fragment. */
  | { kind: "tokens"; accessToken: string; refreshToken: string }
  /** An older same-browser link: exchange the code (needs the browser that asked for it). */
  | { kind: "code"; code: string }
  /** Supabase reported a problem, e.g. an expired link. */
  | { kind: "error"; code: string; description: string };

const SIGN_IN_TYPES = new Set(["magiclink", "signup", "email", "invite"]);

/**
 * Read a sign-in link (or the page URL after following one).
 * `allowedHosts` limits which sites a pasted link may come from: the Supabase project
 * and this app. Returns null for anything that isn't a recognisable sign-in link.
 */
export function parseSignInLink(text: string, allowedHosts: string[]): SignInLink | null {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!allowedHosts.includes(url.host)) return null;

  const query = url.searchParams;
  const fragment = new URLSearchParams(url.hash.replace(/^#/, ""));

  const errorCode = fragment.get("error_code") ?? query.get("error_code") ?? fragment.get("error") ?? query.get("error");
  if (errorCode) {
    const description = fragment.get("error_description") ?? query.get("error_description") ?? "";
    return { kind: "error", code: errorCode, description };
  }

  const accessToken = fragment.get("access_token");
  const refreshToken = fragment.get("refresh_token");
  if (accessToken && refreshToken) return { kind: "tokens", accessToken, refreshToken };

  // Supabase's verify link (from the email) uses `token`; our own callback uses `token_hash`.
  const tokenHash = query.get("token_hash") ?? (url.pathname.endsWith("/auth/v1/verify") ? query.get("token") : null);
  const type = query.get("type") ?? "email";
  if (tokenHash && SIGN_IN_TYPES.has(type)) return { kind: "token_hash", tokenHash, type };

  const code = query.get("code");
  if (code) return { kind: "code", code };

  return null;
}

/** Friendly words for Supabase's sign-in error codes. */
export function signInErrorMessage(code: string): string {
  switch (code) {
    case "otp_expired":
      return "That sign-in link has expired or was already used. Request a new one below.";
    case "access_denied":
      return "That sign-in link didn't work. Request a new one below.";
    default:
      return "That sign-in link didn't work. It may have expired or been used already. Request a new one below.";
  }
}
