/**
 * Course media (covers, lesson pictures, audio, video and captions) moved from the original One DSD app in zone
 * retirement phase 2 part B. The files are not copied into public/; every course page builds their addresses here,
 * from one setting fixed when the site is built:
 *
 * - NEXT_PUBLIC_COURSE_MEDIA_BASE not set (today): the original address (/images/..., /learning/..., /learning-media/...),
 *   which falls through to the original app while it runs. Where that answers nothing (a local build, or after the
 *   switch-off), the course pages hide the picture or player and keep the text and transcripts.
 * - NEXT_PUBLIC_COURSE_MEDIA_BASE=/media/zone: the shared media bucket, through app/media/[...path]/route.ts, under the
 *   keys in data/courses/media-manifest.json (zone/<original path>). Copy the files first with
 *   scripts/zone/upload-course-media.mjs.
 * - Any other base (for example an https address of a public bucket or CDN) is used as given.
 */
const MEDIA_PATH = /^\/(?:images|learning|learning-media|audio|videos)\/[^?#]+\.(?:mp3|mp4|m4a|webm|vtt|webp|jpg|jpeg|png|svg|gif)(?:[?#].*)?$/i;

export function courseMediaBase(env: Record<string, string | undefined> = { NEXT_PUBLIC_COURSE_MEDIA_BASE: process.env.NEXT_PUBLIC_COURSE_MEDIA_BASE }): string {
  return (env.NEXT_PUBLIC_COURSE_MEDIA_BASE ?? "").trim().replace(/\/+$/, "");
}

/** The address a course page uses for a media file from the original app. Other addresses are returned unchanged. */
export function courseMediaSrc(src: string | undefined, base = courseMediaBase()): string | undefined {
  if (!src) return undefined;
  if (!base || !MEDIA_PATH.test(src)) return src;
  return base.replace(/\/+$/, "") + src.split(/[?#]/)[0];
}

/** The bucket key for a media file from the original app (zone/<path>), or undefined for other addresses. */
export function courseMediaKey(src: string): string | undefined {
  return MEDIA_PATH.test(src) ? `zone${decodeURIComponent(src.split(/[?#]/)[0])}` : undefined;
}
