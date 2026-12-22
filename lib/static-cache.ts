/**
 * How long a browser may keep files served from public/ before asking again. Next.js sends them with
 * "max-age=0" unless told otherwise, so every page view re-checked every font, picture, style sheet and script.
 * Hashed build files under /_next/static are already kept for a year by Next.js and are not listed here.
 *
 * These files are not renamed when they change, so none is marked immutable:
 * - fonts: 30 days, and a stale copy may be shown while a fresh one is fetched;
 * - pictures, audio and video: 1 day, then a stale copy may be shown while a fresh one is fetched (up to 30 days);
 * - style sheets and scripts of the compact pages and the toolkit: 5 minutes, with no stale use, so a page never
 *   mixes new markup with old styles for longer than that;
 * - documents and downloads: unchanged (checked every time), so a corrected file is never served stale.
 */
const FONT = "public, max-age=2592000, stale-while-revalidate=31536000";
const MEDIA = "public, max-age=86400, stale-while-revalidate=2592000";
const CODE = "public, max-age=300";

const MEDIA_FILE = "(?:avif|webp|png|jpe?g|gif|svg|ico|mp3|mp4|m4a|webm|vtt)";

export type StaticCacheRule = { source: string; value: string };

// Each source is one path-to-regexp parameter with its own pattern, the form Next.js documents for regex matching.
export const STATIC_CACHE_RULES: StaticCacheRule[] = [
  { source: "/:file((?:fonts/.*|(?:essentials|equity-analysis)/.*\\.woff2?))", value: FONT },
  { source: "/:file((?:images|videos|brief-video|guide-videos|ask-voice|learning-media|captions)/.*)", value: MEDIA },
  { source: `/:file((?:essentials|equity-analysis|learning|learning-pilots|audio|slide-courses)/.*\\.${MEDIA_FILE})`, value: MEDIA },
  { source: "/favicon.ico", value: MEDIA },
  { source: "/:file((?:essentials|equity-analysis)/.*\\.(?:css|js))", value: CODE },
];

/** In the form next.config.ts returns from headers(). */
export function staticCacheHeaders(): Array<{ source: string; headers: Array<{ key: string; value: string }> }> {
  return STATIC_CACHE_RULES.map(rule => ({ source: rule.source, headers: [{ key: "Cache-Control", value: rule.value }] }));
}
