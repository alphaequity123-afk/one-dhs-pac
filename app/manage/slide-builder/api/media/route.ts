import { databaseConfigured } from "@/lib/db";
import { WORDS } from "@/lib/slides/builder-words";
import { KIND_WORDS, LARGEST, limitWords, type MediaKind } from "@/lib/slides/file-types";
import { answer, ownerRequest } from "@/lib/slides/server/guard";
import { siteFiles, siteMediaItem } from "@/lib/slides/server/site-files";
import { storeUpload, uploadsConfigured } from "@/lib/slides/server/uploads";

/**
 * Files for a course. GET lists the files the application already serves and says whether uploads are set up.
 * POST takes an upload (a form with one "file"), or { site: "/path" } for one of the served files, and answers with
 * the media item to add to the course.
 */
export async function GET(request: Request) {
  const stop = await ownerRequest(request);
  if (stop) return stop;
  return answer({ uploads: uploadsConfigured() && databaseConfigured(), files: siteFiles() });
}

export async function POST(request: Request) {
  const stop = await ownerRequest(request);
  if (stop) return stop;
  const type = request.headers.get("content-type") ?? "";
  if (type.startsWith("application/json")) {
    let body: { site?: unknown };
    try { body = await request.json(); } catch { return answer({ problems: [WORDS.uploads.notSiteFile] }, 400); }
    const item = typeof body.site === "string" ? siteMediaItem(body.site) : null;
    return item ? answer({ item }) : answer({ problems: [WORDS.uploads.notSiteFile] }, 404);
  }
  if (!uploadsConfigured() || !databaseConfigured()) return answer({ problems: [WORDS.media.noBucket] }, 503);
  // A request larger than the largest file of any kind is refused before it is read.
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > LARGEST + 64 * 1024) return answer({ problems: [WORDS.uploads.tooLarge("file", `${LARGEST / 1024 / 1024} MB`)] }, 413);
  let file: File | null = null;
  try {
    const form = await request.formData();
    const entry = form.get("file");
    file = entry instanceof File ? entry : null;
  } catch { /* not a form */ }
  if (!file) return answer({ problems: [WORDS.uploads.noFile] }, 400);
  const stored = await storeUpload(file.name, new Uint8Array(await file.arrayBuffer()));
  if (stored.ok) return answer({ item: stored.item }, 201);
  const problem = stored.reason === "empty" ? WORDS.uploads.empty
    : stored.reason === "name" ? WORDS.uploads.refusedName(file.name, stored.found ?? "")
    : stored.reason === "size" ? WORDS.uploads.tooLarge(KIND_WORDS[stored.kind as MediaKind], limitWords(stored.kind as MediaKind))
    : stored.reason === "store" ? WORDS.uploads.failed
    : WORDS.uploads.refusedType;
  return answer({ problems: [problem] }, stored.status);
}
