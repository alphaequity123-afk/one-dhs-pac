import { readFileSync } from "node:fs";
import { describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { bodySha256, courseIdOf, riseCourseData, riseLessonData, type RiseCourseFile } from "../lib/rise/page";
import { fidelityProblem, ownerWording, lineCore } from "../scripts/kb/build-rise";
import { blockStrings } from "../lib/rise/text";
import { resourceDocument } from "../lib/downloads/resource";
import { renderText } from "../lib/downloads/exporters/text";

type Row = { slug: string; legacy_id: string; legacy_href: string; kind: string; title: string; summary: string; body: string; status: string; parent_slug: string | null };
const rows = readFileSync("data/kb/resources.jsonl", "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line) as Row);
const bySlug = new Map(rows.map(row => [row.slug, row]));
const file = JSON.parse(readFileSync("data/rise/dc-i2-the-cultural-iceberg.json", "utf8")) as RiseCourseFile;
const course = bySlug.get(file.slug!)!;
const lessons = rows.filter(row => row.parent_slug === course.slug && row.kind === "lesson");
const published = lessons.map(row => ({ slug: row.slug, title: row.title, summary: row.summary, legacy_href: row.legacy_href, body_sha256: bodySha256(row.body) }));
const page = (row: Row) => ({ slug: row.slug, body: row.body, legacy_href: row.legacy_href, parent_slug: row.parent_slug, parent_title: course.title });

describe("Rise view or reading view", () => {
  it("reads the course and lesson from the older course address only", () => {
    expect(courseIdOf("/courses/dc-i2-the-cultural-iceberg")).toEqual({ courseId: "dc-i2-the-cultural-iceberg" });
    expect(courseIdOf("/courses/a-b/c-d")).toEqual({ courseId: "a-b", lessonId: "c-d" });
    for (const href of [null, "", "/courses/", "/courses/../x", "/learn/a", "/courses/a/b/c", "/courses/A"]) expect(courseIdOf(href)).toBeNull();
  });

  it("shows a lesson from its blocks while the published text is the text they were checked against", () => {
    const data = riseLessonData(file, page(lessons[0]), published, "?path=p1")!;
    expect(data.lessonId).toBe(file.lessons[0].id);
    expect(data.blocks.length).toBeGreaterThan(5);
    expect(data.format).toBe("interactive");
    expect(data.nav).toMatchObject({ slug: course.slug, href: `/r/${course.slug}?path=p1` });
    expect(data.nav.lessons.map(item => item.href)).toEqual(lessons.map(row => `/r/${row.slug}?path=p1`));
    expect(data.nav.lessons.every(item => item.tracked)).toBe(true);
  });

  it("keeps the reading view once an owner has edited the lesson, however small the edit", () => {
    expect(riseLessonData(file, { ...page(lessons[0]), body: lessons[0].body + " " }, published)).toBeNull();
    expect(riseLessonData(file, { ...page(lessons[0]), body: lessons[0].body.replace(/\w+/, "Changed") }, published)).toBeNull();
    expect(riseLessonData(null, page(lessons[0]), published)).toBeNull();
    expect(riseLessonData(file, { ...page(lessons[0]), legacy_href: "/courses/another-course/x" }, published)).toBeNull();
    expect(riseLessonData(file, page(lessons[0]), published.slice(1))).toBeNull();
  });

  it("lists an edited lesson on the cover as a reading and leaves it out of the progress count", () => {
    const edited = published.map((row, i) => i === 1 ? { ...row, body_sha256: bodySha256("edited") } : row);
    const nav = riseCourseData(file, course, edited)!;
    expect(nav.lessons.map(item => item.tracked)).toEqual([true, false, true, true, true, true]);
    // Old course addresses open this course page now (one-codebase step 4), so no lesson links back to the older player.
    expect(nav.lessons[1]).not.toHaveProperty("interactiveHref");
    expect(riseCourseData(file, course, edited.map(row => ({ ...row, body_sha256: "0" })))).toBeNull();
    expect(riseCourseData(file, { ...course, legacy_href: lessons[0].legacy_href }, published)).toBeNull();
  });

  it("only follows lessons the database publishes, in its order", () => {
    const nav = riseCourseData(file, course, [published[2], published[0]])!;
    expect(nav.lessons.map(item => item.id)).toEqual([file.lessons[2].id, file.lessons[0].id]);
  });
});

describe("prepared Rise files against the import", () => {
  const summary = JSON.parse(readFileSync("data/rise/_summary.json", "utf8")) as { lessons: number; riseLessons: number; readingLessons: number };

  it("covers every catalog lesson and says which keep the reading view", () => {
    // 3,838 exported lessons, less the 6 of the earlier Equity vs. equality, plus the 246 lessons of the 56 courses added
    // from the original application (one-codebase step 4), every one of which opens in the Rise view, plus the 12 lessons
    // of the course written in this repository (lib/kb/authored-courses.ts), which do too.
    expect(summary.lessons).toBe(3838 - 6 + 246 + 12);
    expect(summary.riseLessons + summary.readingLessons).toBe(summary.lessons);
    expect(summary.readingLessons).toBe(849);
    expect(summary.riseLessons).toBeGreaterThan(2000);
  });

  it("records the hash of exactly the text that was imported", () => {
    for (const lesson of file.lessons) expect(lesson.bodySha256).toBe(bodySha256(bySlug.get(lesson.slug!)!.body));
  });

  it("refuses blocks whose wording differs from the imported reading in either direction", () => {
    const lesson = file.lessons[0], row = bySlug.get(lesson.slug!)!;
    const subject = { summary: ownerWording(row.summary), blocks: lesson.blocks };
    // The prepared file leaves the lesson summary to the page; the check uses the pack summary, which opens the body.
    const packSummary = row.body.split("\n")[0];
    expect(fidelityProblem({ ...subject, summary: packSummary }, file.sources, row.body, row.legacy_id)).toBeNull();
    const line = row.body.split("\n").find(text => text.length > 80)!;
    expect(fidelityProblem({ ...subject, summary: packSummary }, file.sources, row.body.replace(line, line + " An owner added this."), row.legacy_id)).toMatch(/reading has a line the blocks do not/);
    expect(fidelityProblem({ ...subject, summary: packSummary, blocks: [...lesson.blocks, { kind: "statement", text: "Words the reading never had." }] }, file.sources, row.body, row.legacy_id)).toMatch(/blocks have a line the reading does not/);
    expect(lineCore("Option 2 — recommended response: Ask first")).toBe("Ask first");
    expect(lineCore("3. Third item")).toBe("Third item");
  });

  it("applies the owner's wording rules to block text as the import does", () => {
    expect(ownerWording("Ask the responsible office.")).not.toContain("office");
    expect(ownerWording("Leading Self")).toBe("Self-awareness and growth");
    expect(ownerWording("Plain sentence.")).toBe("Plain sentence.");
  });
});

describe("downloads carry the whole lesson, including what a continue gate holds back", () => {
  it("Word, PDF and the other copies are made from the published text, not from the page", () => {
    const row = lessons[0], lesson = file.lessons[0];
    const resource = { ...row, id: "x", collection_id: "courses", collection_title: "Courses", parent_id: "p", parent_title: course.title, tier: null, outcome_area_id: null, outcome_title: null, audience: [], source_url: null, source_name: null, updated_at: new Date(0), origin_unit: null } as unknown as Parameters<typeof resourceDocument>[0];
    const text = renderText(resourceDocument(resource, [], null, `https://example.org/r/${row.slug}`)).toString("utf8").replace(/\s+/g, " ");
    const gate = lesson.blocks.findIndex(block => block.kind === "continue");
    expect(gate).toBeGreaterThan(0);
    const gated = lesson.blocks.slice(gate).flatMap(blockStrings).filter(value => !/</.test(value) && value.length > 30);
    expect(gated.length).toBeGreaterThan(10);
    for (const value of gated) expect(text).toContain(value.replace(/\s+/g, " "));
    const check = lesson.blocks.find(block => block.kind === "check");
    const scenario = lesson.blocks.find(block => block.kind === "scenario");
    if (check?.kind !== "check" || scenario?.kind !== "scenario") throw new Error("sample lesson needs a check and a scenario");
    expect(text).toContain(check.right.replace(/\s+/g, " "));
    expect(text).toContain(check.wrong.replace(/\s+/g, " "));
    for (const option of scenario.options) expect(text).toContain(option.feedback.replace(/\s+/g, " "));
  });
});
