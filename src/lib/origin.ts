/**
 * Cross-site request protection (CSRF) and the CORS stance.
 *
 * Moodtape's API is only for Moodtape's own pages: it sends no CORS headers, so other
 * sites can't read its responses. This check also stops other sites from *triggering*
 * actions (spending AI credit, saving to Spotify, signing out) in a signed-in visitor's
 * browser. Browsers label requests with Origin and Sec-Fetch-Site; requests from tools
 * without those labels carry no visitor's cookies, so they can't act as anyone.
 */

const STATE_CHANGING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function isAllowedRequestOrigin(req: {
  method: string;
  /** The Origin header, if sent. */
  origin: string | null;
  /** The Sec-Fetch-Site header, if sent. */
  fetchSite: string | null;
  /** The host the request was sent to (x-forwarded-host, else host). */
  host: string | null;
}): boolean {
  if (!STATE_CHANGING.has(req.method.toUpperCase())) return true;

  if (req.origin && req.origin !== "null") {
    try {
      return new URL(req.origin).host === req.host;
    } catch {
      return false;
    }
  }
  if (req.origin === "null") return false; // Sandboxed or privacy-stripped origins: refuse.

  if (req.fetchSite) return req.fetchSite === "same-origin" || req.fetchSite === "none";
  return true;
}
