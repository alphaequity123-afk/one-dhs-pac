import "server-only";
import { createHash } from "node:crypto";
import { mediaOrigins } from "@/lib/security-headers";
import { readMediaFile } from "@/lib/slides/media-files";
import type { MediaItem, SlideCourse } from "@/lib/slides/schema";
import type { CourseSite } from "@/scripts/courses/package/page";
import { courseData, ending, learnerCopy, playerPage, type PageOptions } from "@/scripts/courses/package/slides";
import { mediaSources } from "./packages";

/**
 * The player page as the application serves it: the owner's preview of a draft (/manage/slide-builder/…/preview) and
 * a published version on One DSD (/learn/course/<slug>). The course is written into the page; the player and its
 * fixed files are the site's own (public/slide-player, public/course-copy).
 */

/** Inside the site, addresses such as "/learn" open on the site itself. */
const IN_SITE: CourseSite = { name: "One DSD", organization: "Disability Services Division", address: "" };

/** A media file's name under /learn/course/<slug>/media/: its id and its ending. */
export const servedName = (item: MediaItem) => `${item.id}${ending(item.src ?? "")}`;

/** The cues of captions kept in a file, read once for the page (pictures and recordings load from their own addresses). */
async function captionFiles(course: SlideCourse): Promise<Map<string, Uint8Array>> {
  const found = new Map<string, Uint8Array>();
  const sources = mediaSources();
  await Promise.all(course.media.filter(item => item.kind === "captions" && item.src && !item.cues).map(async item => {
    try {
      const bytes = await readMediaFile(item, sources);
      if (bytes) found.set(item.id, bytes);
    } catch { /* the captions are left out; the checks list captions that are missing */ }
  }));
  return found;
}

export type Served = { html: string; headers: Record<string, string> };

/** The page, and the headers that go with it: the one inline script (the course) is allowed by its hash alone. */
export async function servedPage(course: SlideCourse, src: (item: MediaItem) => string, preview?: PageOptions["preview"]): Promise<Served> {
  const captions = await captionFiles(course);
  const learner = learnerCopy(course, item => captions.get(item.id), src, "leave-out");
  const inline = courseData(learner);
  const html = playerPage({ course: learner, site: IN_SITE, scorm: false, assets: "/", data: { inline }, ...(preview ? { preview } : {}) });
  const hash = createHash("sha256").update(inline).digest("base64");
  const media = mediaOrigins().join(" ");
  return {
    html,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
      // As on the toolkit player's page (app/learn/equity-toolkit/route.ts), with the course's one inline script
      // allowed by its hash, and pictures and recordings from the media bucket (where the media links lead).
      "Content-Security-Policy": [
        "default-src 'self'",
        `script-src 'self' 'sha256-${hash}'`,
        `img-src 'self' data: ${media}`.trim(),
        `media-src 'self' ${media}`.trim(),
        "style-src 'self' 'unsafe-inline'",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'self'",
      ].join("; "),
    },
  };
}
