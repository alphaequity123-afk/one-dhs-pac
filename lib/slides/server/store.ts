import "server-only";
import { sql } from "@/lib/db";
import { newId } from "@/lib/slides/ids";
import type { SlideCourse } from "@/lib/slides/schema";

/**
 * The course store for slide courses: platform_courses (supabase/migrations/0024_course_platform.sql). Every query
 * reads and writes only One DSD's rows and only slide courses. A save names the revision it started from; when another
 * window has saved since, nothing is written and the newer revision comes back, so the owner can choose.
 */

export type CourseRow = {
  id: string;
  slug: string;
  title: string;
  revision: number;
  updated_at: Date;
  deleted_at: Date | null;
  shown_version: number | null;
};

const UNIT = "dsd";
const KIND = "slides";

export async function listCourses(): Promise<CourseRow[]> {
  return sql()<CourseRow[]>`select id, slug, title, revision, updated_at, deleted_at, shown_version from platform_courses
    where unit = ${UNIT} and kind = ${KIND} order by updated_at desc limit 500`;
}

export async function readCourse(id: string): Promise<{ row: CourseRow; draft: unknown } | null> {
  const [row] = await sql()<(CourseRow & { draft: unknown })[]>`select id, slug, title, revision, updated_at, deleted_at, shown_version, draft
    from platform_courses where unit = ${UNIT} and kind = ${KIND} and id = ${id} and deleted_at is null`;
  if (!row) return null;
  const { draft, ...rest } = row;
  return { row: rest, draft };
}

/**
 * The short names a course shows its learners at: each course's own (on its row) and, while a version is shown, the
 * one written in that version. A course keeps the address of its shown version until it publishes again, so no other
 * course may take either. `except` leaves one course's own names out.
 */
async function slugsInUse(like: string, except?: string): Promise<Set<string>> {
  const rows = await sql()<{ slug: string }[]>`select c.slug from platform_courses c
      where c.unit = ${UNIT} and (${except ?? null}::text is null or c.id <> ${except ?? null}) and (c.slug = ${like} or c.slug like ${like.slice(0, 56) + "-%"})
    union
    select v.document->'course'->>'slug' as slug from platform_courses c join platform_course_versions v on v.course_id = c.id and v.number = c.shown_version
      where c.unit = ${UNIT} and (${except ?? null}::text is null or c.id <> ${except ?? null}) and v.purpose = 'published'`;
  return new Set(rows.map(row => row.slug));
}

/** A slug no other course has: the one asked for, or it with -2, -3 and so on. */
async function freeSlug(slug: string): Promise<string> {
  const taken = await slugsInUse(slug);
  if (!taken.has(slug)) return slug;
  for (let n = 2; n < 1000; n++) {
    const next = `${slug.slice(0, 60 - String(n).length - 1)}-${n}`;
    if (!taken.has(next)) return next;
  }
  return `${slug.slice(0, 49)}-${Date.now().toString(36)}`;
}

/**
 * Keeps a new course. Its id and slug are changed when another course already has them, so a file opened twice, or a
 * script brought in twice, becomes a second course rather than replacing the first.
 */
export async function createCourse(course: SlideCourse): Promise<{ row: CourseRow; course: SlideCourse }> {
  let id = course.id;
  const [existing] = await sql()<{ id: string }[]>`select id from platform_courses where id = ${id}`;
  if (existing) {
    const used = new Set((await sql()<{ id: string }[]>`select id from platform_courses`).map(row => row.id));
    id = newId(used);
  }
  const slug = await freeSlug(course.slug);
  const kept: SlideCourse = { ...course, id, slug };
  const [row] = await sql()<CourseRow[]>`insert into platform_courses (id, unit, kind, slug, title, draft)
    values (${id}, ${UNIT}, ${KIND}, ${slug}, ${kept.title}, ${sql().json(kept as never)})
    returning id, slug, title, revision, updated_at, deleted_at, shown_version`;
  return { row, course: kept };
}

export type Saved =
  | { ok: true; revision: number; updated_at: Date }
  | { ok: false; why: "conflict"; revision: number; updated_at: Date }
  | { ok: false; why: "missing" }
  | { ok: false; why: "slug" };

/** Saves the draft when the stored revision is still the one the editor started from. */
export async function saveDraft(id: string, course: SlideCourse, revision: number): Promise<Saved> {
  if ((await slugsInUse(course.slug, id)).has(course.slug)) return { ok: false, why: "slug" };
  try {
    const [row] = await sql()<{ revision: number; updated_at: Date }[]>`update platform_courses
      set draft = ${sql().json(course as never)}, title = ${course.title}, slug = ${course.slug}, revision = revision + 1, updated_at = now()
      where unit = ${UNIT} and kind = ${KIND} and id = ${id} and deleted_at is null and revision = ${revision}
      returning revision, updated_at`;
    if (row) return { ok: true, revision: row.revision, updated_at: row.updated_at };
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return { ok: false, why: "slug" };
    throw error;
  }
  const [current] = await sql()<{ revision: number; updated_at: Date }[]>`select revision, updated_at from platform_courses
    where unit = ${UNIT} and kind = ${KIND} and id = ${id} and deleted_at is null`;
  return current ? { ok: false, why: "conflict", revision: current.revision, updated_at: current.updated_at } : { ok: false, why: "missing" };
}

/** Deletes a course (it can be restored), or restores it. */
export async function setDeleted(id: string, deleted: boolean): Promise<CourseRow | null> {
  const [row] = await sql()<CourseRow[]>`update platform_courses set deleted_at = case when ${deleted}::boolean then now() else null end
    where unit = ${UNIT} and kind = ${KIND} and id = ${id} and (deleted_at is null) = ${deleted}
    returning id, slug, title, revision, updated_at, deleted_at, shown_version`;
  return row ?? null;
}

export type MediaRow = { sha256: string; kind: string; type: string; bytes: number; width: number | null; height: number | null; seconds: number | null; name: string; alt: string | null };

/** Records an uploaded file once; the same file uploaded again keeps its first record. */
export async function recordMedia(entry: Omit<MediaRow, "alt">): Promise<MediaRow> {
  await sql()`insert into platform_media (unit, sha256, kind, type, bytes, width, height, seconds, name)
    values (${UNIT}, ${entry.sha256}, ${entry.kind}, ${entry.type}, ${entry.bytes}, ${entry.width}, ${entry.height}, ${entry.seconds}, ${entry.name})
    on conflict (unit, sha256) do nothing`;
  const [row] = await sql()<MediaRow[]>`select sha256, kind, type, bytes::float8 as bytes, width, height, seconds, name, alt from platform_media where unit = ${UNIT} and sha256 = ${entry.sha256}`;
  return row;
}

export async function mediaRecord(sha256: string): Promise<MediaRow | null> {
  const [row] = await sql()<MediaRow[]>`select sha256, kind, type, bytes::float8 as bytes, width, height, seconds, name, alt from platform_media where unit = ${UNIT} and sha256 = ${sha256}`;
  return row ?? null;
}

/*
 * Published versions (platform_course_versions): numbered copies of the course file that never change once written.
 * The course row's shown_version names the one One DSD shows at /learn/course/<slug>; null shows none.
 */

export type VersionRow = { number: number; created_at: Date; title: string; slug: string; slides: number };

/** Keeps the course file as the next numbered version. Two publishes at once each get their own number. */
export async function publishVersion(id: string, file: unknown): Promise<VersionRow | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const [row] = await sql()<VersionRow[]>`insert into platform_course_versions (course_id, number, document, purpose)
        select c.id, coalesce((select max(v.number) from platform_course_versions v where v.course_id = c.id), 0) + 1, ${sql().json(file as never)}, 'published'
        from platform_courses c where c.unit = ${UNIT} and c.kind = ${KIND} and c.id = ${id} and c.deleted_at is null
        returning number, created_at, document->'course'->>'title' as title, document->'course'->>'slug' as slug,
          (select count(*)::int from jsonb_array_elements(document->'course'->'sections') s, jsonb_array_elements(s->'slides')) as slides`;
      return row ?? null;
    } catch (error) {
      if ((error as { code?: string }).code !== "23505") throw error;
    }
  }
  return null;
}

/** Every published version's course file, oldest first: what keeps slide numbers the same from version to version. */
export async function publishedDocuments(id: string): Promise<unknown[]> {
  const rows = await sql()<{ document: unknown }[]>`select v.document from platform_course_versions v join platform_courses c on c.id = v.course_id
    where c.unit = ${UNIT} and c.kind = ${KIND} and c.id = ${id} and v.purpose = 'published' order by v.number`;
  return rows.map(row => row.document);
}

/** The course's published versions, newest first. */
export async function listVersions(id: string): Promise<VersionRow[]> {
  return sql()<VersionRow[]>`select v.number, v.created_at, v.document->'course'->>'title' as title, v.document->'course'->>'slug' as slug,
      (select count(*)::int from jsonb_array_elements(v.document->'course'->'sections') s, jsonb_array_elements(s->'slides')) as slides
    from platform_course_versions v join platform_courses c on c.id = v.course_id
    where c.unit = ${UNIT} and c.kind = ${KIND} and c.id = ${id} and c.deleted_at is null and v.purpose = 'published'
    order by v.number desc limit 200`;
}

/** One published version's course file, exactly as it was kept. */
export async function readVersion(id: string, number: number): Promise<unknown | null> {
  const [row] = await sql()<{ document: unknown }[]>`select v.document from platform_course_versions v join platform_courses c on c.id = v.course_id
    where c.unit = ${UNIT} and c.kind = ${KIND} and c.id = ${id} and c.deleted_at is null and v.purpose = 'published' and v.number = ${number}`;
  return row?.document ?? null;
}

/**
 * Shows a published version on One DSD, or (null) shows none. Answers null when the course or version is not there,
 * and "slug" when another course uses the short name that version was published with.
 */
export async function setShown(id: string, number: number | null): Promise<CourseRow | null | "slug"> {
  if (number !== null) {
    const [version] = await sql()<{ slug: string }[]>`select v.document->'course'->>'slug' as slug from platform_course_versions v
      join platform_courses c on c.id = v.course_id where c.unit = ${UNIT} and c.kind = ${KIND} and c.id = ${id} and v.number = ${number} and v.purpose = 'published'`;
    if (version && (await slugsInUse(version.slug, id)).has(version.slug)) return "slug";
  }
  const [row] = await sql()<CourseRow[]>`update platform_courses c set shown_version = ${number}
    where c.unit = ${UNIT} and c.kind = ${KIND} and c.id = ${id} and c.deleted_at is null
      and (${number}::int is null or exists (select 1 from platform_course_versions v where v.course_id = c.id and v.number = ${number} and v.purpose = 'published'))
    returning id, slug, title, revision, updated_at, deleted_at, shown_version`;
  return row ?? null;
}

/**
 * The version One DSD shows at /learn/course/<slug>: the shown version whose own short name is the one asked for.
 * Saving, starting and showing keep that name to one course (`slugsInUse`).
 */
export async function shownBySlug(slug: string): Promise<{ courseId: string; number: number; document: unknown } | null> {
  const [row] = await sql()<{ course_id: string; number: number; document: unknown }[]>`select v.course_id, v.number, v.document
    from platform_courses c join platform_course_versions v on v.course_id = c.id and v.number = c.shown_version
    where c.unit = ${UNIT} and c.kind = ${KIND} and c.deleted_at is null and v.purpose = 'published'
      and v.document->'course'->>'slug' = ${slug}
    order by v.created_at desc limit 1`;
  return row ? { courseId: row.course_id, number: row.number, document: row.document } : null;
}
