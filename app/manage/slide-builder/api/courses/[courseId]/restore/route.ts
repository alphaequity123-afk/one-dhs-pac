import { databaseConfigured } from "@/lib/db";
import { WORDS } from "@/lib/slides/builder-words";
import { listed } from "@/lib/slides/server/courses";
import { answer, ownerRequest } from "@/lib/slides/server/guard";
import { setDeleted } from "@/lib/slides/server/store";

/** Brings a deleted course back to the course list. */
export async function POST(request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const stop = await ownerRequest(request);
  if (stop) return stop;
  if (!databaseConfigured()) return answer({ problems: [WORDS.list.unavailable] }, 503);
  const { courseId } = await params;
  const row = await setDeleted(courseId, false);
  if (!row) return answer({ problems: [WORDS.refused.notFound] }, 404);
  return answer({ course: listed(row) });
}
