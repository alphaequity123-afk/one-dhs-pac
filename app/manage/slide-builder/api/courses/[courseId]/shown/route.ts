import { databaseConfigured } from "@/lib/db";
import { WORDS } from "@/lib/slides/builder-words";
import { listed } from "@/lib/slides/server/courses";
import { answer, ownerRequest } from "@/lib/slides/server/guard";
import { setShown } from "@/lib/slides/server/store";

type Context = { params: Promise<{ courseId: string }> };

/** Shows a published version on One DSD (PUT, naming the version), or stops showing the course (DELETE). */
export async function PUT(request: Request, { params }: Context) {
  const stop = await ownerRequest(request);
  if (stop) return stop;
  if (!databaseConfigured()) return answer({ problems: [WORDS.list.unavailable] }, 503);
  const { courseId } = await params;
  let body: { version?: unknown };
  try { body = await request.json(); } catch { return answer({ problems: [WORDS.list.unreadable] }, 400); }
  if (!Number.isInteger(body.version) || (body.version as number) < 1) return answer({ problems: [WORDS.list.unreadable] }, 400);
  const row = await setShown(courseId, body.version as number);
  if (row === "slug") return answer({ problems: [WORDS.publish.slugTaken] }, 409);
  if (!row) return answer({ problems: [WORDS.refused.notFound] }, 404);
  return answer({ course: listed(row) });
}

export async function DELETE(request: Request, { params }: Context) {
  const stop = await ownerRequest(request);
  if (stop) return stop;
  if (!databaseConfigured()) return answer({ problems: [WORDS.list.unavailable] }, 503);
  const { courseId } = await params;
  const row = await setShown(courseId, null);
  if (!row || row === "slug") return answer({ problems: [WORDS.refused.notFound] }, 404);
  return answer({ course: listed(row) });
}
