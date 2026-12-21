import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { courseIdOf } from "./page";

/** A lesson's recorded discussion from the original application: still cast pictures, the conversation and captions. */
export type LessonVideo = { src: string; captions: string; poster: string; seconds: number; transcript: string[] };

let videos: Record<string, LessonVideo> | undefined;

/**
 * The discussion video of a lesson added from the original application (data/rise/_videos.json, written by
 * `npm run kb:build` from data/kb/source/added-pack-courses.json.gz), or null. The recording keeps its address.
 */
export function lessonVideo(legacyHref: string | null | undefined): LessonVideo | null {
  const id = courseIdOf(legacyHref);
  if (!id?.lessonId) return null;
  try { videos ??= JSON.parse(readFileSync(join(process.cwd(), "data", "rise", "_videos.json"), "utf8")) as Record<string, LessonVideo>; } catch { videos = {}; }
  return videos[`${id.courseId}/${id.lessonId}`] ?? null;
}
