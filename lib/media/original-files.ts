/**
 * Files the original One DSD application served from its public folder and that this application now serves from its
 * own media bucket, at the same addresses (one-codebase plan, steps 3 and 10). They were copied, byte for byte as the
 * original served them, by scripts/media/copy-from-original.ts; data/media/original-files.json lists every copied
 * address with its size and fingerprint.
 *
 * Each object is stored under ORIGINAL_PREFIX followed by its address, so `/toolkit-work/index.html` is the bucket key
 * `original/toolkit-work/index.html`. The addresses reach app/original-files/[...path]/route.ts through the
 * `afterFiles` rewrites below, so a file this application holds in public/ still answers first.
 */
export const ORIGINAL_PREFIX = "original/";

/** The internal address the rewrites lead to. Not linked anywhere; it accepts only the addresses below. */
export const ORIGINAL_ROUTE = "/original-files";

/**
 * Step 3: media the 2027 pages already show. Step 10: the self-directed course player, its audio discussions and the
 * four shared files its pages load from the site root. Step 4: the tool pages and documents under /library and the
 * older lesson player's practice recordings. Step 9: the CLAS and intercultural lesson recordings. Each entry is a
 * folder (ends in "/") or one exact file.
 */
export const MOVED_FOLDERS = [
  "/images/covers/",
  "/images/lessons/",
  "/videos/equity-outcome-map/",
  "/videos/equity-in-practice/",
  "/videos/equity-toolkit-worked-example/",
  "/learning/equity-everyday-decisions/",
  "/toolkit-work/",
  "/learning/self-directed/",
  "/learning/audio-discussions/",
  // Step 4: the two folders of tool pages and documents the original served under /library, which is no longer sent
  // to the original application.
  "/library/equity-review-tools/",
  "/library/one-dsd-planning/",
  // Step 4: the practice recordings the original lesson player played beside some lessons (components/lesson-practice.tsx).
  "/audio/learning-examples/",
  // Step 9: the CLAS and intercultural lessons' videos, posters, captions, transcripts, chapters and discussions.
  "/learning/clas-curriculum/",
  "/learning/intercultural-curriculum/",
] as const;
/** Course picture folders: /images/course-61/, /images/course-rec/ and so on. */
export const COURSE_IMAGE_FOLDER = /^\/images\/course-[a-z0-9-]+\//;
export const MOVED_FILES = [
  "/standalone-shell.js",
  "/standalone-shell.css",
  "/internal-standalone.css",
  "/source-link-map.json",
  "/learning/geffen-read-aloud/legacy-course-player.js",
] as const;

/** One path segment as the original's public folder can hold it: no traversal, separators or control characters. */
function safeSegment(segment: string): boolean {
  return segment.length > 0 && segment.length <= 200 && segment !== "." && segment !== ".."
    && !/[\\/\u0000-\u001f\u007f]/.test(segment);
}

/** The bucket key for an address that moved, or null for any other address. `address` is decoded, without a query. */
export function originalFileKey(address: string): string | null {
  if (!address.startsWith("/")) return null;
  const segments = address.slice(1).split("/");
  if (!segments.every(safeSegment)) return null;
  const moved = (MOVED_FILES as readonly string[]).includes(address)
    || (COURSE_IMAGE_FOLDER.test(address) && segments.length >= 3)
    || MOVED_FOLDERS.some(folder => address.startsWith(folder) && address.length > folder.length);
  return moved ? ORIGINAL_PREFIX + segments.join("/") : null;
}

/** The address an `afterFiles` rewrite sends to the route, one rule per moved folder or file. */
export function originalFileRewrites(): Array<{ source: string; destination: string }> {
  return [
    ...MOVED_FOLDERS.map(folder => ({ source: `${folder}:path+`, destination: `${ORIGINAL_ROUTE}${folder}:path+` })),
    { source: "/images/:folder(course-[a-z0-9-]+)/:path+", destination: `${ORIGINAL_ROUTE}/images/:folder/:path+` },
    ...MOVED_FILES.map(file => ({ source: file, destination: ORIGINAL_ROUTE + file })),
  ];
}

const TYPES: Record<string, string> = {
  html: "text/html; charset=UTF-8", css: "text/css; charset=UTF-8", js: "application/javascript; charset=UTF-8",
  json: "application/json; charset=UTF-8", txt: "text/plain; charset=UTF-8", vtt: "text/vtt; charset=UTF-8",
  svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif",
  mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", mp4: "video/mp4", webm: "video/webm", pdf: "application/pdf",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/** The type to send when storage gives none. The copy stores the type the original sent, which normally wins. */
export function typeFor(key: string): string {
  return TYPES[key.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";
}

/** Recordings are answered in bounded parts, as the other media routes are (see app/original-files/[...path]/route.ts). */
export function isRecording(key: string): boolean {
  return /\.(?:mp4|webm|mp3|wav|m4a)$/i.test(key);
}

/**
 * The protection the original application sent with these files (its next.config.ts), kept so moving them does not
 * lower it: the player and toolkit pages load only from this site and may not be framed by another.
 */
export const ORIGINAL_FILE_HEADERS: Record<string, string> = {
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests; media-src 'self' blob:",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
};

/**
 * How long a browser may keep a file. The player's data files carry a fingerprint in their names and never change
 * (the original sent them as immutable); everything else may change in place, so pages and scripts are re-checked and
 * pictures and recordings kept for a day, as lib/static-cache.ts does for this application's own files.
 */
export function cacheControlFor(key: string): string {
  if (/^original\/learning\/self-directed\/data\/[^/]+-[0-9a-f]{12}\.json$/.test(key)) return "public, max-age=31536000, immutable";
  if (/\.(?:html|css|js|json)$/i.test(key)) return "public, max-age=0, must-revalidate";
  return "public, max-age=86400, stale-while-revalidate=2592000";
}

/** Largest part of a recording sent in one response; the player asks for the next part as playback advances. */
export const PART_BYTES = 8 * 1024 * 1024;

/** A "bytes=start-" or "bytes=start-end" request limited to one part. Other forms are passed on unchanged. */
export function boundedRange(range: string): string {
  const match = /^bytes=(\d+)-(\d*)$/i.exec(range.trim());
  if (!match) return range;
  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : Infinity;
  if (!Number.isSafeInteger(start) || start + PART_BYTES > Number.MAX_SAFE_INTEGER || end < start) return range;
  return `bytes=${start}-${Math.min(end, start + PART_BYTES - 1)}`;
}
