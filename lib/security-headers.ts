/**
 * Protection every page and file of this application is sent with. Until 2026-12-21 only the pages the original
 * One DSD application supplied carried these (its next.config.ts); this application's own pages carried almost none,
 * so a reader's protection depended on which application answered the page (one-codebase review, 2026-12-21).
 *
 * - The site is an internal staff program: search engines are asked not to index it, as robots.txt already says.
 * - Other sites may not frame it; same-site framing is allowed.
 * - The microphone may be used by this site only (spoken Ask and dictation); camera and location by no one.
 * - Links to other sites send no address; same-site requests keep theirs.
 * - Browsers always use HTTPS for this site once seen.
 * A full content security policy is deliberately not set here: pages that need one set their own, and a site-wide
 * policy needs its own measured rollout so it cannot silently stop a script or a recording.
 */
export const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), browsing-topics=()" },
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
] as const;

export function securityHeaders(): Array<{ source: string; headers: Array<{ key: string; value: string }> }> {
  return [{ source: "/:path*", headers: SECURITY_HEADERS.map(header => ({ ...header })) }];
}
