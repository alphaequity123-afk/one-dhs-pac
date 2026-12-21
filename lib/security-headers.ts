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
 * A site-wide content security policy is sent in report-only mode (below), so it cannot stop a script or a recording;
 * pages that need an enforced one still set their own.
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

/**
 * Other sites the pages load recordings and pictures from: the media bucket that /media/... answers with a short-lived
 * address (app/media/[...path]/route.ts, lib/media/bucket.ts), and the original application while the fallback lasts
 * (lib/dsd-zone.ts). Read when the service runs, because the bucket is configured on the running service.
 */
export function mediaOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const origins = new Set<string>();
  const add = (value: string | undefined, bucket?: string, pathStyle = true) => {
    if (!value || !URL.canParse(value)) return;
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return;
    if (bucket && !pathStyle) url.hostname = `${bucket}.${url.hostname}`;
    origins.add(url.origin);
  };
  add(env.MEDIA_BUCKET_ENDPOINT, env.MEDIA_BUCKET_NAME, env.MEDIA_BUCKET_URL_STYLE === "path");
  add(env.DHS_DSD_ZONE_ORIGIN || env.PAC_BUILD_ZONE_ORIGIN);
  return [...origins];
}

/**
 * The site-wide content security policy, sent as Content-Security-Policy-Report-Only (one-codebase plan, step 1(c)).
 * Report-only: a browser blocks nothing and only notes in its console what an enforced policy would have stopped.
 * It is built to allow everything the pages load today (measured on both sites on 2026-12-21):
 * - scripts and styles from this site, including the inline scripts Next.js writes into every page and inline styles;
 * - pictures from this site, data: and blob: addresses (downloads made in the browser) and the media hosts above;
 * - recordings from this site, blob: and the media hosts; fonts from this site and data:;
 * - connections to this site only: Ask (/api/ask, /api/ask/speak, /api/ask-attachment), spoken Ask's socket
 *   (/api/ask/live, relayed by live-relay.cjs), visit totals and downloads all stay on this site;
 * - frames from this site only, and this site framed only by itself (as X-Frame-Options says).
 * Enforcing it later would block: any script, style, picture, recording or connection from a site not listed;
 * plugins (object-src); forms sent to other sites; and a page that sets <base> elsewhere.
 */
export function contentSecurityPolicyReportOnly(env: NodeJS.ProcessEnv = process.env): string {
  const media = mediaOrigins(env).join(" ");
  const withMedia = (sources: string) => media ? `${sources} ${media}` : sources;
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    `img-src ${withMedia("'self' data: blob:")}`,
    `media-src ${withMedia("'self' blob:")}`,
    "font-src 'self' data:",
    `connect-src ${withMedia("'self'")}`,
    "frame-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");
}
