/** Supabase settings, or null when the app runs without accounts (local-only mode). */
export function supabaseConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url, key } : null;
}

/** Sections that need a signed-in user when accounts are enabled. */
export const PROTECTED_PATHS = ["/journal", "/calendar", "/library", "/account"];

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Emails allowed to sign in, from ALLOWED_EMAILS (comma-separated). Empty means anyone. */
export function allowedEmails(): string[] {
  return (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isEmailAllowed(email: string | undefined | null): boolean {
  const allowed = allowedEmails();
  return allowed.length === 0 || (!!email && allowed.includes(email.trim().toLowerCase()));
}
