import { databaseConfigured } from "@/lib/db";
import { WORDS } from "@/lib/slides/builder-words";
import { packageBytes, runChecks } from "@/lib/slides/checks";
import { fileText } from "@/lib/slides/draft";
import { draftFile } from "@/lib/slides/server/courses";
import { answer, ownerRequest } from "@/lib/slides/server/guard";
import { listVersions, publishVersion, readCourse, type VersionRow } from "@/lib/slides/server/store";

type Context = { params: Promise<{ courseId: string }> };

const version = (row: VersionRow) => ({ number: row.number, createdAt: new Date(row.created_at).toISOString(), title: row.title, slug: row.slug, slides: row.slides });

/** The course's published versions, and the one One DSD shows. */
export async function GET(_request: Request, { params }: Context) {
  const stop = await ownerRequest();
  if (stop) return stop;
  if (!databaseConfigured()) return answer({ problems: [WORDS.list.unavailable] }, 503);
  const { courseId } = await params;
  const found = await readCourse(courseId);
  if (!found) return answer({ problems: [WORDS.refused.notFound] }, 404);
  const file = draftFile(found.draft);
  return answer({ versions: (await listVersions(courseId)).map(version), shown: found.row.shown_version, bytes: file.ok ? packageBytes(file.course) : 0 });
}

/**
 * Publishes the saved draft as the next numbered version. The draft is checked again here: anything marked "stops
 * publishing" keeps it from being published, and nothing else does.
 */
export async function POST(request: Request, { params }: Context) {
  const stop = await ownerRequest();
  if (stop) return stop;
  if (!databaseConfigured()) return answer({ problems: [WORDS.list.unavailable] }, 503);
  const { courseId } = await params;
  let body: { revision?: unknown };
  try { body = await request.json(); } catch { return answer({ problems: [WORDS.list.unreadable] }, 400); }
  const found = await readCourse(courseId);
  if (!found) return answer({ problems: [WORDS.refused.notFound] }, 404);
  if (body.revision !== found.row.revision) return answer({ problems: [WORDS.publish.notSaved] }, 409);
  const file = draftFile(found.draft);
  if (!file.ok) return answer({ problems: file.problems }, 422);
  const stops = runChecks(file.course).filter(item => item.stops);
  if (stops.length) return answer({ problems: stops.map(item => `${item.where}: ${item.words}`), stops: stops.map(item => item.key) }, 422);
  const row = await publishVersion(courseId, JSON.parse(fileText(file.course)));
  if (!row) return answer({ problems: [WORDS.refused.notFound] }, 404);
  return answer({ version: version(row), versions: (await listVersions(courseId)).map(version) }, 201);
}
