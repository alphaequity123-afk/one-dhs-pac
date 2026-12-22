import { databaseConfigured } from "@/lib/db";
import { WORDS } from "@/lib/slides/builder-words";
import { packageBytes, runChecks } from "@/lib/slides/checks";
import { fileText } from "@/lib/slides/draft";
import { draftFile } from "@/lib/slides/server/courses";
import { answer, ownerRequest } from "@/lib/slides/server/guard";
import { keepPublishedNumbers } from "@/lib/slides/ids";
import type { SlideCourse } from "@/lib/slides/schema";
import { listVersions, publishedDocuments, publishVersion, readCourse, type VersionRow } from "@/lib/slides/server/store";

type Context = { params: Promise<{ courseId: string }> };

const version = (row: VersionRow) => ({ number: row.number, createdAt: new Date(row.created_at).toISOString(), title: row.title, slug: row.slug, slides: row.slides });

/** The course's published versions, and the one One DSD shows. */
export async function GET(request: Request, { params }: Context) {
  const stop = await ownerRequest(request);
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
  const stop = await ownerRequest(request);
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
  // Each slide keeps the number earlier versions gave it, so learners' saved places stay with their slides.
  const earlier = (await publishedDocuments(courseId)).map(numbered).filter(entry => entry !== null);
  const course = keepPublishedNumbers(file.course, earlier);
  const renumbered = course === file.course ? 0
    : course.sections.flatMap(section => section.slides).filter((slide, i) => slide.number !== file.course.sections.flatMap(entry => entry.slides)[i].number).length;
  const row = await publishVersion(courseId, JSON.parse(fileText(course)));
  if (!row) return answer({ problems: [WORDS.refused.notFound] }, 404);
  return answer({ version: version(row), versions: (await listVersions(courseId)).map(version), renumbered }, 201);
}

/** The slide numbers of a published version, read loosely: a version that cannot be read gives none. */
function numbered(document: unknown): Pick<SlideCourse, "nextNumber" | "sections"> | null {
  const course = (document as { course?: Partial<SlideCourse> } | null)?.course;
  if (!course || !Number.isInteger(course.nextNumber) || !Array.isArray(course.sections)) return null;
  const sections = course.sections.map(section => ({ ...section, slides: (Array.isArray(section?.slides) ? section.slides : []).filter(slide => typeof slide?.id === "string" && Number.isInteger(slide?.number)) }));
  return { nextNumber: course.nextNumber as number, sections };
}
