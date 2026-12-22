import { databaseConfigured } from "@/lib/db";
import { WORDS } from "@/lib/slides/builder-words";
import { openCourse } from "@/lib/slides/draft";
import { draftFile, listed } from "@/lib/slides/server/courses";
import { answer, ownerRequest } from "@/lib/slides/server/guard";
import { readCourse, saveDraft, setDeleted } from "@/lib/slides/server/store";

type Context = { params: Promise<{ courseId: string }> };

/** One course's draft: read it (GET), save it (PUT, naming the revision it started from), or delete it (DELETE). */
export async function GET(_request: Request, { params }: Context) {
  const stop = await ownerRequest();
  if (stop) return stop;
  if (!databaseConfigured()) return answer({ problems: [WORDS.list.unavailable] }, 503);
  const { courseId } = await params;
  const found = await readCourse(courseId);
  if (!found) return answer({ problems: [WORDS.refused.notFound] }, 404);
  const file = draftFile(found.draft);
  if (!file.ok) return answer({ problems: file.problems }, 422);
  return answer({ file: file.text, revision: found.row.revision, updatedAt: listed(found.row).updatedAt });
}

export async function PUT(request: Request, { params }: Context) {
  const stop = await ownerRequest();
  if (stop) return stop;
  if (!databaseConfigured()) return answer({ problems: [WORDS.list.unavailable] }, 503);
  const { courseId } = await params;
  let body: { file?: unknown; revision?: unknown };
  try { body = await request.json(); } catch { return answer({ problems: [WORDS.list.unreadable] }, 400); }
  if (!Number.isInteger(body.revision)) return answer({ problems: [WORDS.list.unreadable] }, 400);
  const opened = openCourse(body.file);
  if (!opened.ok) return answer({ problems: opened.problems }, 422);
  if (opened.course.id !== courseId) return answer({ problems: [WORDS.list.unreadable] }, 422);
  const saved = await saveDraft(courseId, opened.course, body.revision as number);
  if (saved.ok) return answer({ revision: saved.revision, updatedAt: new Date(saved.updated_at).toISOString() });
  if (saved.why === "conflict") return answer({ revision: saved.revision, updatedAt: new Date(saved.updated_at).toISOString(), conflict: true }, 409);
  if (saved.why === "slug") return answer({ problems: ["Another course already uses this short name. Choose another one."] }, 422);
  return answer({ problems: [WORDS.refused.notFound] }, 404);
}

export async function DELETE(_request: Request, { params }: Context) {
  const stop = await ownerRequest();
  if (stop) return stop;
  if (!databaseConfigured()) return answer({ problems: [WORDS.list.unavailable] }, 503);
  const { courseId } = await params;
  const row = await setDeleted(courseId, true);
  if (!row) return answer({ problems: [WORDS.refused.notFound] }, 404);
  return answer({ course: listed(row) });
}
