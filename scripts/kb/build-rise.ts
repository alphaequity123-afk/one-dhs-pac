/**
 * Prepare the Rise-style course view from the committed lesson snapshot and the import that was just built.
 *
 *   node scripts/kb/build-rise.ts        (runs as the last step of `npm run kb:build`)
 *
 * Reads data/kb/source/course-lesson-blocks.json.gz and data/kb/resources.jsonl; writes one small file per
 * course under data/rise/ (not committed, like resources.jsonl). Nothing else is read or changed.
 *
 * A lesson is offered in the Rise view only when its blocks say exactly what the imported reading says:
 * the owner's wording rules are applied to each string as the import applies them to the reading, and then
 * every line of the reading must be found in the blocks and every line of the blocks in the reading. The
 * file records the SHA-256 of that reading; the page compares it with the published text, so a lesson an
 * owner has edited, or one whose reviewed wording differs from its pack, keeps the reading view.
 */
import { currentPlanText } from "./plan-references.ts";
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readableImportBody } from "../../lib/kb/import-text.ts";
import { stripInternalIds } from "../../lib/kb/text.ts";
import { repairMojibake } from "../../lib/kb/mojibake.ts";
import { responsibleWording } from "../../lib/kb/responsible-wording.ts";
import { withoutRetiredLabels } from "../../lib/kb/retired-labels.ts";
import { withoutSystemNotices } from "../../lib/kb/system-notices.ts";
import { blockStrings, mapBlockStrings } from "../../lib/rise/text.ts";
import { withoutGates, DEFAULT_LABELS } from "../../lib/rise/from-pack.ts";
import type { RiseBlock, RiseSource } from "../../lib/rise/types.ts";
import type { CourseFormat } from "../../lib/rise/classify.ts";
import type { RiseCourseFile } from "../../lib/rise/page.ts";
import type { AddedPackCourse } from "../../lib/kb/added-pack-courses.ts";
import { authoredPackCourses } from "../../lib/kb/authored-courses.ts";

export type SnapshotLesson = { id: string; legacyId: string; href: string; title: string; summary: string; minutes: number; sourceSha256: string; readingSha256: string; blocks: RiseBlock[] };
export type SnapshotCourse = { courseId: string; href: string; title: string; description: string; scope: string; hero: { src: string; alt: string }; sources: RiseSource[]; lessons: SnapshotLesson[] };
export type ImportedRow = { slug: string; legacy_id: string; legacy_href: string; kind: string; title: string; summary: string; body: string; status: string; parent_slug: string | null };

/** The owner's wording rules, in the order the import applies them to a reading (scripts/kb/build-import.ts). */
export const ownerWording = (text: string) => withoutRetiredLabels(withoutSystemNotices(responsibleWording(repairMojibake(text))));

/** Labels the reading prints around answers; the Rise view shows the same content with its own controls. */
const READING_ONLY = new Set(["Answer review", "Feedback for the correct response", "Feedback for another response", "Available categories", "Items to categorize", "Prompt", "Explanation", "Response to this choice", "Sources",
  // The reading prints these section labels even where a pack has nothing under them.
  DEFAULT_LABELS.objective, DEFAULT_LABELS.objectives, DEFAULT_LABELS.keyPoints, DEFAULT_LABELS.practice, DEFAULT_LABELS.scenario, DEFAULT_LABELS.transfer]);
const INTERFACE_ONLY = new Set([DEFAULT_LABELS.sortingDone]);
/** A line without the reading's own numbering and answer prefixes, so both views compare word for word. */
export const lineCore = (line: string) => line.trim()
  .replace(/^Option \d+(?: — recommended response)?:\s*/, "").replace(/^Correct response:\s*/, "").replace(/^Category:\s*/, "")
  .replace(/^(?:•|\d+\.)\s+/, "").replace(/^\((\S+)\)$/, "$1").replace(/\s+/g, " ").trim();
const lines = (text: string) => text.split(/\n+/).map(lineCore).filter(Boolean);
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

/** Why a lesson's blocks do not say exactly what its imported reading says, or null when they do. */
export function fidelityProblem(lesson: { summary: string; blocks: RiseBlock[] }, sources: RiseSource[], body: string, legacyId: string): string | null {
  const shown = [lesson.summary, ...lesson.blocks.flatMap(blockStrings), ...sources.flatMap(source => [source.title, source.note, source.href])].filter(text => text.trim());
  const blockLines = new Set<string>();
  for (const text of shown) {
    const plain = readableImportBody(text, [legacyId]);
    // The import removes internal identifiers from a reading (addresses are kept). Text that holds one would differ here.
    const prose = readableImportBody(text.replace(/https?:\/\/[^\s<>()"']+|\/(?:courses|c|r|learn|community|media)\/[^\s<>()"']+/g, " "));
    if (stripInternalIds(prose, [legacyId]) !== prose) return "the pack text holds an internal identifier the reading leaves out";
    for (const line of lines(plain)) blockLines.add(line);
  }
  const bodyLines = new Set(lines(body));
  for (const line of bodyLines) if (!blockLines.has(line) && !READING_ONLY.has(line)) return `the reading has a line the blocks do not: ${line.slice(0, 80)}`;
  for (const line of blockLines) if (!bodyLines.has(line) && !INTERFACE_ONLY.has(line)) return `the blocks have a line the reading does not: ${line.slice(0, 80)}`;
  return null;
}

const publishedPlanSource = {"title":"Minnesota Olmstead Plan · Approved December 2026","href":"https://mn.gov/olmstead/assets/Minnesota-Olmstead-Plan_tcm1143-778063.pdf","note":"The lesson refers to the September draft. This link opens the plan the Subcabinet approved on December 11, 2026."};
export function buildRiseCourse(course: SnapshotCourse, rows: Map<string, ImportedRow>, format: CourseFormat): RiseCourseFile {
  const parent = rows.get(course.href);
  const hasPlan=course.sources.some(s=>s.href.includes("768001"));
  const revise=(text:string)=>hasPlan?currentPlanText(ownerWording(text)):ownerWording(text);
  const sources = course.sources.map(source => ({ title: revise(source.title), href: revise(source.href), note: revise(source.note) }));
  return {
    schemaVersion: 1, courseId: course.courseId, slug: parent?.status === "published" ? parent.slug : null, title: parent?.title ?? course.title, format, sources: sources.map(s => s.href.split("#")[0] === "https://mn.gov/olmstead/assets/Minnesota%20Olmstead%20Plan%20-%20September%202026_tcm1143-768001.pdf" ? publishedPlanSource : s),
    lessons: course.lessons.map(lesson => {
      const row = rows.get(lesson.href);
      const worded = lesson.blocks.map(block => mapBlockStrings(block, revise));
      const blocks = format === "reading" ? withoutGates(worded) : worded;
      const base = { id: lesson.id, slug: row?.slug ?? null, title: row?.title ?? lesson.title, summary: row?.summary ?? "", minutes: lesson.minutes };
      if (!row || row.status !== "published") return { ...base, slug: null, bodySha256: null, reason: "not published in this catalog", blocks: [] };
      const problem = fidelityProblem({ summary: revise(lesson.summary), blocks: worded }, sources, row.body, lesson.legacyId);
      return problem ? { ...base, bodySha256: null, reason: problem, blocks: [] } : { ...base, bodySha256: sha(row.body), blocks };
    }),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const snapshotPath = `${root}data/kb/source/course-lesson-blocks.json.gz`;
  const out = `${root}data/rise`;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  if (!existsSync(snapshotPath)) { console.log(JSON.stringify({ riseCourses: 0, note: "no lesson snapshot" })); process.exit(0); }
  const snapshot = JSON.parse(gunzipSync(readFileSync(snapshotPath)).toString("utf8")) as { courses: SnapshotCourse[] };
  // Courses added after the export, or rebuilt since (one-codebase step 4): their lessons come from the added
  // snapshot, which replaces any earlier version of the same course.
  const addedPath = `${root}data/kb/source/added-pack-courses.json.gz`;
  const added = existsSync(addedPath) ? JSON.parse(gunzipSync(readFileSync(addedPath)).toString("utf8")) as { courses: AddedPackCourse[]; videos: Record<string, unknown> } : { courses: [], videos: {} };
  // Courses written in this repository in the Rise format (lib/kb/authored-courses.ts) are prepared the same way.
  added.courses.push(...authoredPackCourses());
  const addedIds = new Set(added.courses.map(course => course.courseId));
  snapshot.courses = [...snapshot.courses.filter(course => !addedIds.has(course.courseId)), ...added.courses.map(course => ({
    courseId: course.courseId, href: `/courses/${course.courseId}`, title: course.title, description: course.summary, scope: course.scope, hero: course.hero, sources: course.sources,
    lessons: course.lessons.map(lesson => ({ id: lesson.id, legacyId: `added-pack:${course.courseId}/${lesson.id}`, href: `/courses/${course.courseId}/${lesson.id}`, title: lesson.title,
      summary: lesson.summary, minutes: lesson.minutes, sourceSha256: "", readingSha256: lesson.readingSha256, blocks: lesson.blocks })),
  }))];
  writeFileSync(`${out}/_videos.json`, JSON.stringify(added.videos));
  const classification = JSON.parse(readFileSync(`${root}data/kb/source/course-format-classification.json`, "utf8")) as { courses: Array<{ courseId: string; format: CourseFormat }> };
  const formats = new Map<string, CourseFormat>([...classification.courses.map(course => [course.courseId, course.format] as const), ...added.courses.map(course => [course.courseId, course.format] as const)]);
  const rows = new Map<string, ImportedRow>();
  for (const line of readFileSync(`${root}data/kb/resources.jsonl`, "utf8").split("\n")) {
    if (!line) continue;
    const row = JSON.parse(line) as ImportedRow;
    if ((row.kind === "course" || row.kind === "lesson" || row.kind === "culture_profile") && row.legacy_href?.startsWith("/courses/")) rows.set(row.legacy_href, row);
  }
  let lessons = 0, ready = 0, whole = 0, partial = 0, none = 0;
  const reasons: Record<string, number> = {};
  for (const course of snapshot.courses) {
    const file = buildRiseCourse(course, rows, formats.get(course.courseId) ?? "interactive");
    const ok = file.lessons.filter(lesson => lesson.bodySha256).length;
    lessons += file.lessons.length; ready += ok;
    if (ok === file.lessons.length) whole++; else if (ok) partial++; else none++;
    for (const lesson of file.lessons) if (lesson.reason) { const key = lesson.reason.split(":")[0]; reasons[key] = (reasons[key] ?? 0) + 1; }
    writeFileSync(`${out}/${course.courseId}.json`, JSON.stringify(file));
  }
  writeFileSync(`${out}/_summary.json`, JSON.stringify({ courses: snapshot.courses.length, lessons, riseLessons: ready, readingLessons: lessons - ready, coursesWhollyRise: whole, coursesPartlyRise: partial, coursesReadingOnly: none, reasons }, null, 1) + "\n");
  console.log(JSON.stringify({ riseCourses: snapshot.courses.length, lessons, riseLessons: ready, readingLessons: lessons - ready, coursesWhollyRise: whole, coursesPartlyRise: partial, coursesReadingOnly: none, reasons }));
}
