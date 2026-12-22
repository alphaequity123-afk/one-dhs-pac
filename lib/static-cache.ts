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
 *
 * The web copy of the course (public/equity-analysis-toolkit, docs/EQUITY-ANALYSIS-TOOLKIT-WEB-COPY.md) follows the
 * same rules for its pictures, recordings and fonts: the header's font in dhs/, and the course's own fonts under lib/
 * that keep their names (lib/fonts/Lato2-Bold.woff). Two things are its own:
 * - the authoring tool names most files under lib/ after their contents, so a changed file has a new name. Those
 *   files may be kept for a year and are the only ones marked immutable. The installer stops if such a file ever
 *   changes under the same name;
 * - index.html, runtime-data.js, dhs/course.css, lib/sandbox/sandbox.html and the three entry.js files keep their
 *   names from one export to the next and have no rule, so they are checked every time and a corrected course is
 *   never mixed with old files.
 */
const FONT = "public, max-age=2592000, stale-while-revalidate=31536000";
const MEDIA = "public, max-age=86400, stale-while-revalidate=2592000";
const CODE = "public, max-age=300";
export const NAMED_AFTER_CONTENTS = "public, max-age=31536000, immutable";

/** A file of the course copy that the authoring tool named after its contents, as a path inside the copy. */
export const COURSE_HASHED_FILE = "lib/(?:[^/]+/)*[0-9a-f]{8,}\\.(?:js|css|woff2?|ttf)";
/** A font of the course copy that keeps its name, as a path inside the copy. Never one that the line above fits. */
export const COURSE_NAMED_FONT = "(?:dhs/.*\\.woff2?|lib/(?:[^/]+/)*(?![0-9a-f]{8,}\\.)[^/]+\\.(?:woff2?|ttf))";

const MEDIA_FILE = "(?:avif|webp|png|jpe?g|gif|svg|ico|mp3|mp4|m4a|webm|vtt)";

export type StaticCacheRule = { source: string; value: string };

// Each source is one path-to-regexp parameter with its own pattern, the form Next.js documents for regex matching.
export const STATIC_CACHE_RULES: StaticCacheRule[] = [
  { source: `/:file((?:fonts/.*|(?:essentials|equity-analysis)/.*\\.woff2?|equity-analysis-toolkit/${COURSE_NAMED_FONT}))`, value: FONT },
  { source: "/:file((?:images|videos|brief-video|guide-videos|ask-voice|learning-media|captions)/.*)", value: MEDIA },
  { source: `/:file((?:essentials|equity-analysis|learning|learning-pilots|audio|equity-analysis-toolkit/(?:assets|dhs))/.*\\.${MEDIA_FILE})`, value: MEDIA },
  { source: "/favicon.ico", value: MEDIA },
  { source: "/:file((?:essentials|equity-analysis)/.*\\.(?:css|js))", value: CODE },
  { source: `/:file(equity-analysis-toolkit/${COURSE_HASHED_FILE})`, value: NAMED_AFTER_CONTENTS },
];

/** In the form next.config.ts returns from headers(). */
export function staticCacheHeaders(): Array<{ source: string; headers: Array<{ key: string; value: string }> }> {
  return STATIC_CACHE_RULES.map(rule => ({ source: rule.source, headers: [{ key: "Cache-Control", value: rule.value }] }));
}
