import { databaseConfigured } from "@/lib/db";
import { ID_PATTERN } from "@/lib/slides/ids";
import { draftFile } from "@/lib/slides/server/courses";
import { NO_STORE, ownerRequest } from "@/lib/slides/server/guard";
import { servedPage } from "@/lib/slides/server/served";
import { readCourse } from "@/lib/slides/server/store";

type Context = { params: Promise<{ courseId: string }> };

const ownerMedia = (src: string) => (src.startsWith("bucket:") ? `/manage/slide-builder/api/media/${src.slice("bucket:".length)}` : src);

/**
 * The owner's preview: the learner player with the saved draft, opened at ?start=<slide id> in ?view=slide or
 * ?view=reading. The player keeps the visit in memory only, so a preview never changes a place saved in this browser.
 */
export async function GET(request: Request, { params }: Context) {
  const stop = await ownerRequest(request);
  if (stop) return stop;
  const none = new Response(null, { status: 404, headers: NO_STORE });
  if (!databaseConfigured()) return none;
  const { courseId } = await params;
  const found = await readCourse(courseId);
  const file = found ? draftFile(found.draft) : null;
  if (!file?.ok) return none;
  const asked = new URL(request.url).searchParams;
  const start = asked.get("start") ?? "";
  const view = asked.get("view") === "reading" ? "reading" : "slide";
  const page = await servedPage(file.course, item => ownerMedia(item.src ?? ""), { ...(ID_PATTERN.test(start) ? { start } : {}), view });
  return new Response(page.html, { headers: { ...page.headers, ...NO_STORE, "X-Frame-Options": "SAMEORIGIN" } });
}
