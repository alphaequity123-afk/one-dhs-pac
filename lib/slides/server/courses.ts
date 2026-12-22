import "server-only";
import { join } from "node:path";
import { allSlides, fileText, newCourse, openCourse } from "@/lib/slides/draft";
import { WORDS } from "@/lib/slides/builder-words";
import type { SlideCourse } from "@/lib/slides/schema";
import { importChecked, type ScriptLesson } from "@/scripts/slides/import-script";
import { createCourse, readCourse, type CourseRow } from "./store";

/**
 * Making a new slide course, in each of the four ways the course list offers: a new course, a course file, a
 * slide-by-slide script, or a copy of another course. Each comes back checked and kept, or with plain problems.
 */
export type Start =
  | { start: "new"; title?: string }
  | { start: "file"; file: unknown }
  | { start: "script"; lessons: unknown; title?: string }
  | { start: "copy"; id: string };

export type Started = { ok: true; row: CourseRow; course: SlideCourse; notes?: number } | { ok: false; status: number; problems: string[] };

const isLesson = (value: unknown): value is ScriptLesson => {
  const lesson = value as ScriptLesson;
  return Boolean(lesson) && typeof lesson === "object" && typeof lesson.title === "string" && Array.isArray(lesson.slides)
    && lesson.slides.every(slide => slide && typeof slide === "object" && typeof slide.id === "string" && typeof slide.title === "string" && typeof slide.narration === "string");
};

export async function startCourse(body: Start): Promise<Started> {
  switch (body?.start) {
    case "new": {
      const title = typeof body.title === "string" && /\S/.test(body.title) ? body.title.trim().slice(0, 120) : WORDS.starter.courseTitle;
      const kept = await createCourse(newCourse(title));
      return { ok: true, ...kept };
    }
    case "file": {
      const opened = openCourse(body.file);
      if (!opened.ok) return { ok: false, status: 422, problems: opened.problems };
      const kept = await createCourse(opened.course);
      return { ok: true, ...kept };
    }
    case "script": {
      const lessons = Array.isArray(body.lessons) ? body.lessons.flat() : [];
      if (!lessons.length || !lessons.every(isLesson)) return { ok: false, status: 422, problems: [WORDS.list.scriptUnreadable] };
      try {
        const sorted = [...lessons].sort((a, b) => (Number(a.lesson) || 0) - (Number(b.lesson) || 0));
        const title = typeof body.title === "string" && /\S/.test(body.title) ? body.title.trim().slice(0, 120) : undefined;
        const { file, report } = importChecked(sorted, { publicFolder: join(process.cwd(), "public"), ...(title ? { title } : {}) });
        const kept = await createCourse(file.course);
        return { ok: true, ...kept, notes: report.notes.length };
      } catch (error) {
        return { ok: false, status: 422, problems: [WORDS.list.scriptUnreadable, ...(error instanceof Error ? error.message.split("\n").slice(1, 6) : [])] };
      }
    }
    case "copy": {
      const source = typeof body.id === "string" ? await readCourse(body.id) : null;
      if (!source) return { ok: false, status: 404, problems: [WORDS.refused.notFound] };
      const opened = openCourse(source.draft && typeof source.draft === "object" ? { format: "slide-course", version: 1, course: source.draft } : null);
      if (!opened.ok) return { ok: false, status: 422, problems: opened.problems };
      const course = { ...opened.course, title: WORDS.starter.copy(opened.course.title).slice(0, 120) };
      const kept = await createCourse({ ...course, slug: `${course.slug.slice(0, 55)}-copy` });
      return { ok: true, ...kept };
    }
    default:
      return { ok: false, status: 400, problems: [WORDS.list.failed] };
  }
}

/** A course row as the course list shows it. */
export const listed = (row: CourseRow) => ({
  id: row.id, slug: row.slug, title: row.title, revision: row.revision,
  updatedAt: new Date(row.updated_at).toISOString(), deletedAt: row.deleted_at ? new Date(row.deleted_at).toISOString() : null,
  shownVersion: row.shown_version,
});

/** The stored draft as the editor opens it: the course file's text and the revision it was saved at. */
export function draftFile(draft: unknown): { ok: true; text: string; course: SlideCourse } | { ok: false; problems: string[] } {
  const opened = openCourse({ format: "slide-course", version: 1, course: draft });
  if (!opened.ok) return opened;
  return { ok: true, text: fileText(opened.course), course: opened.course };
}

export const slideCount = (course: SlideCourse) => allSlides(course).length;
