import "server-only";

/**
 * True if the request's Origin matches the host it's hitting — a lightweight
 * CSRF guard for state-changing API routes. A cross-site POST carries the
 * attacker's Origin, which won't match. Same-origin fetches always match.
 * (Requests with no Origin header — non-browser clients — are allowed through
 * because the admin session cookie is still required.)
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
