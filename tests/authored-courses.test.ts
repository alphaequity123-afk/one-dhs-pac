import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import whatBringsUsHere from "../data/kb/source/authored-courses/what-brings-us-here.json" with { type: "json" };
import { AUTHORED_COURSE_FILES, AuthoredCourseSchema, authoredCourseProblems, authoredPackCourse, authoredPackCourses, type AuthoredCourse } from "../lib/kb/authored-courses";
import { withAddedPackCourses } from "../lib/kb/added-pack-courses";
import { ManifestSchema } from "../lib/kb/manifest";
import { resolvePublishedLegacyLinks } from "../lib/kb/source-link-paths";
import { resourceImage } from "../lib/kb/resource-images";
import { bodySha256, type RiseCourseFile } from "../lib/rise/page";
import { blockStrings } from "../lib/rise/text";
import type { RiseBlock } from "../lib/rise/types";

/**
 * Courses written in this repository in the Rise format (lib/kb/authored-courses.ts). The first is "What Brings Us
 * Here": eleven story lessons and a closing lesson. These checks hold the course to the catalog's own rules: every
 * lesson opens in the Rise view, nothing is scored, and every link and picture is one the application can show.
 */
const course = AuthoredCourseSchema.parse(whatBringsUsHere);
const lessons = course.sections.flatMap(section => section.lessons);
const pack = authoredPackCourse(whatBringsUsHere);
const copy = (): AuthoredCourse => structuredClone(course);
const firstBlock = <K extends RiseBlock["kind"]>(from: AuthoredCourse, kind: K) => {
  for (const lesson of from.sections.flatMap(section => section.lessons)) {
    const index = lesson.blocks.findIndex(block => block.kind === kind);
    if (index >= 0) return { lesson, index, block: lesson.blocks[index] as Extract<AuthoredCourse["sections"][number]["lessons"][number]["blocks"][number], { kind: K }> };
  }
  throw new Error(`The course has no ${kind} block.`);
};

describe("a course written in this repository", () => {
  it("loads every registered file", () => {
    expect(AUTHORED_COURSE_FILES).toHaveLength(1);
    expect(authoredPackCourses().map(item => item.courseId)).toEqual(["what-brings-us-here"]);
    expect(authoredCourseProblems(course)).toEqual([]);
  });

  it("has eleven story lessons and a closing lesson, each with a practice situation where the story has one", () => {
    expect(course.sections.map(section => section.lessons.length)).toEqual([4, 3, 4, 1]);
    expect(lessons.map(lesson => lesson.id)).toEqual(Array.from({ length: 12 }, (_, i) => `wbuh-${String(i + 1).padStart(2, "0")}`));
    for (const lesson of lessons.slice(0, 11)) {
      const kinds = lesson.blocks.map(block => block.kind);
      expect(kinds.filter(kind => kind === "scenario").length, lesson.id).toBeGreaterThanOrEqual(1);
      expect(kinds, lesson.id).toEqual(expect.arrayContaining(["statement", "tabs", "numbered"]));
      const last = lesson.blocks.at(-1)!;
      expect(last.kind === "html" && last.heading, lesson.id).toBe("Use it at work");
    }
    expect(pack.format).toBe("interactive");
  });

  it("gives every practice response its own reply and does not always put the recommended one in the same place", () => {
    const scenarios = lessons.flatMap(lesson => lesson.blocks.filter(block => block.kind === "scenario"));
    expect(scenarios).toHaveLength(12);
    for (const scenario of scenarios) {
      expect(scenario.options).toHaveLength(4);
      expect(new Set(scenario.options.map(option => option.feedback)).size).toBe(4);
    }
    expect(new Set(scenarios.map(scenario => scenario.options.findIndex(option => option.best))).size).toBeGreaterThan(2);
    const checks = lessons.flatMap(lesson => lesson.blocks.filter(block => block.kind === "check"));
    expect(checks).toHaveLength(9);
    expect(new Set(checks.map(check => check.options.findIndex(option => option.correct))).size).toBeGreaterThan(2);
  });

  it("is voluntary practice: nothing in it scores, grades or labels the person, or calls the course required", () => {
    const text = [course.summary, ...course.description, ...course.outcomes, ...lessons.flatMap(lesson => [lesson.title, lesson.summary, ...lesson.blocks.flatMap(block => blockStrings(block as RiseBlock))])]
      .join("\n").replace(/<[^>]+>/g, " ");
    expect(text).toContain("Nothing is scored.");
    expect(text.replace("Nothing is scored.", "")).not.toMatch(/\b(?:scor(?:e|es|ed|ing)|grad(?:e|es|ed|ing)|quiz|required|mandatory|assigned to you|pass mark|certificate|your result)\b/i);
    expect(text).not.toMatch(/—/);
  });

  it("refuses a file that breaks the format", () => {
    const twoAnswers = copy(); firstBlock(twoAnswers, "check").block.options.forEach(option => { option.correct = true; });
    expect(authoredCourseProblems(twoAnswers).join(" ")).toContain("exactly one marked answer");
    const noBest = copy(); firstBlock(noBest, "scenario").block.options.forEach(option => { delete option.best; });
    expect(authoredCourseProblems(noBest).join(" ")).toContain("recommended response");
    const markup = copy(); firstBlock(markup, "html").block.html += '<script>alert(1)</script><p onclick="x()">Hello</p>';
    expect(authoredCourseProblems(markup).join(" ")).toContain("allow-list");
    const sameTitle = copy(); sameTitle.sections[0].lessons[1].title = sameTitle.sections[0].lessons[0].title;
    expect(authoredCourseProblems(sameTitle).join(" ")).toContain("share the title");
    const gateLast = copy(); gateLast.sections[0].lessons[0].blocks.push({ kind: "continue" });
    expect(authoredCourseProblems(gateLast).join(" ")).toContain("continue gate");
    expect(() => authoredPackCourse(twoAnswers)).toThrow(/cannot load/);
    expect(() => authoredPackCourse({ ...course, extra: true })).toThrow();
  });

  it("enters the catalog as a course with one lesson record per lesson, at the Rise addresses", () => {
    const rows = withAddedPackCourses([], { schemaVersion: 1, replaces: [], courses: [pack], videos: {} } as Parameters<typeof withAddedPackCourses>[1]);
    expect(rows).toHaveLength(13);
    expect(rows[0]).toMatchObject({ slug: "what-brings-us-here", kind: "course", legacy_id: "added-pack:what-brings-us-here", legacy_href: "/courses/what-brings-us-here", parent_slug: null, status: "published" });
    expect(rows.slice(1).map(row => [row.slug, row.kind, row.parent_slug, row.legacy_href])).toEqual(lessons.map(lesson =>
      [`what-brings-us-here--${lesson.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`, "lesson", "what-brings-us-here", `/courses/what-brings-us-here/${lesson.id}`]));
    // The reading a person downloads or searches opens with the lesson's summary and holds every line of its blocks.
    for (const [i, lesson] of pack.lessons.entries()) {
      expect(lesson.body.startsWith(lessons[i].summary)).toBe(true);
      expect(lesson.readingSha256).toMatch(/^[0-9a-f]{64}$/);
    }
    expect(rows[0].body).toContain("What you will be able to do");
  });

  it("sits in a block with links to records that exist, and has its workforce tags and area", () => {
    const block = ManifestSchema.parse(JSON.parse(readFileSync("data/blocks/added-courses.json", "utf8")));
    const item = block.items.find(entry => entry.id === "what-brings-us-here")!;
    expect(item).toMatchObject({ legacy_id: "added-pack:what-brings-us-here", kind: "course", level: "foundational", all_job_families: true });
    expect(item.links.map(link => link.to)).toEqual(expect.arrayContaining(["dc-s21-person-centered-practices-in-minnesota", "dhs-equity-analysis-toolkit", "dhs-equity-policy", "dc-i60-the-national-clas-standards"]));
    const tags = JSON.parse(readFileSync("data/workforce/tags.json", "utf8")).items as Record<string, { competencies: string[] }>;
    const areas = JSON.parse(readFileSync("data/workforce/areas.json", "utf8")).items as Record<string, string[]>;
    expect(tags["what-brings-us-here"].competencies).toEqual(["disability-inclusion", "inclusion-humility", "equity-analysis"]);
    expect(areas["what-brings-us-here"]).toEqual(["dsd"]);
  });

  it("shows a picture only on the pages it was made for, and every picture file is there", () => {
    const hrefs = ["/courses/what-brings-us-here", ...lessons.map(lesson => `/courses/what-brings-us-here/${lesson.id}`)];
    const pictured = hrefs.filter(href => resourceImage(href));
    expect(pictured).toHaveLength(11);
    expect(resourceImage("/courses/what-brings-us-here/wbuh-09")).toBeNull();
    expect(resourceImage("/courses/what-brings-us-here/wbuh-12")).toBeNull();
    for (const href of pictured) {
      const picture = resourceImage(href)!;
      expect(existsSync(`public${picture.src}`), picture.src).toBe(true);
      expect(picture.alt.length, href).toBeGreaterThan(20);
    }
    expect(resourceImage("/courses/what-brings-us-here")!.src).toBe(course.cover.src);
    expect(resourceImage("/courses/what-brings-us-here/unknown")).toBeNull();
  });
});

const resourcesFile = "data/kb/resources.jsonl", riseFile = "data/rise/what-brings-us-here.json";
describe.runIf(existsSync(resourcesFile) && existsSync(riseFile))("the course in the prepared catalog", () => {
  type Row = { slug: string; legacy_href: string | null; kind: string; status: string; body: string; parent_slug: string | null };
  const rows = readFileSync(resourcesFile, "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line) as Row);
  const file = JSON.parse(readFileSync(riseFile, "utf8")) as RiseCourseFile;

  it("opens every lesson in the Rise view, checked against exactly the text that was imported", () => {
    expect(file.lessons).toHaveLength(12);
    const bySlug = new Map(rows.map(row => [row.slug, row]));
    for (const lesson of file.lessons) {
      expect(lesson.reason, lesson.id).toBeUndefined();
      expect(lesson.blocks.length, lesson.id).toBeGreaterThan(5);
      expect(lesson.bodySha256, lesson.id).toBe(bodySha256(bySlug.get(lesson.slug!)!.body));
    }
    expect(rows.filter(row => row.parent_slug === "what-brings-us-here" && row.kind === "lesson" && row.status === "published")).toHaveLength(12);
  });

  it("links only to pages the catalog publishes, so each link can be followed", () => {
    // The page follows a link only when exactly one published record answers to it (lib/kb/source-link-paths.ts).
    const links = [...new Set([...course.sources.map(source => source.href),
      ...lessons.flatMap(lesson => lesson.blocks.flatMap(block => blockStrings(block as RiseBlock))).flatMap(text => [...text.matchAll(/href="([^"]+)"/g)].map(match => match[1]))])];
    expect(links.length).toBeGreaterThan(10);
    const resolved = resolvePublishedLegacyLinks(links, rows);
    for (const href of links) expect(resolved[href], href).toMatch(/^\/r\/[a-z0-9-]+$/);
    // The Minnesota brief shares its older address with its sections, which is why the lessons use its page address.
    expect(resolvePublishedLegacyLinks(["/minnesota-communities/minnesota"], rows)).toEqual({});
    for (const lesson of lessons.slice(0, 11)) expect(blockStrings(lesson.blocks.at(-1) as RiseBlock).join(" "), lesson.id).toMatch(/href="\//);
  });
});
