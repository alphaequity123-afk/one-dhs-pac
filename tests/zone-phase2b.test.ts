import { renderToStaticMarkup } from "react-dom/server";
import { execFileSync } from "node:child_process";
import { createElement, type ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => false, sql: () => { throw new Error("no database in tests"); } }));
vi.mock("@/lib/ask/screen-context", () => ({}));
import Course, { generateMetadata as courseTitle } from "@/app/courses/[courseId]/page";
import Lesson, { generateMetadata as lessonTitle } from "@/app/courses/[courseId]/[lessonId]/page";
import TribalReferral from "@/app/learn/tribal-referral/page";
import { COURSE_INDEX, COURSE_REDIRECTS, DSD_LABEL, courseRedirectHref, isPortedLesson, portedCourse, riseLessons } from "@/lib/courses/catalog";
import type { PackCourse, RiseCourse } from "@/lib/courses/types";
import { courseMediaBase, courseMediaKey, courseMediaSrc } from "@/lib/media/course-media";
import { mediaKey } from "@/lib/media/bucket";
import { zoneRedirects } from "@/lib/zone-redirects";
import manifest from "../data/courses/media-manifest.json";
import nextConfig from "../next.config";

afterEach(() => vi.unstubAllEnvs());

type Unit = "dhs" | "dsd";
const as = (unit: Unit) => vi.stubEnv("PAC_UNIT", unit);
const html = async (page: ReactElement | Promise<ReactElement>) => renderToStaticMarkup(await page);
const course = (courseId: string) => html(Course({ params: Promise.resolve({ courseId }) }));
const lesson = (courseId: string, lessonId: string) => html(Lesson({ params: Promise.resolve({ courseId, lessonId }) }));
/** What a page function throws instead of rendering: "NEXT_REDIRECT;replace;<to>;307;" or the not-found digest. */
const thrown = async (run: () => unknown) => {
  try { await run(); } catch (error) { return String((error as { digest?: string }).digest ?? error); }
  return "";
};
const redirectOf = async (courseId: string, lessonId?: string) => {
  const digest = await thrown(() => lessonId ? Lesson({ params: Promise.resolve({ courseId, lessonId }) }) : Course({ params: Promise.resolve({ courseId }) }));
  return /^NEXT_REDIRECT;\w+;([^;]+);/.exec(digest)?.[1] ?? digest;
};
/** Owner rules: the site is never called a program and never described as generated; headings are not in title case. */
const plainNaming = (text: string, name: string) => {
  expect(/\b(?:this|our) program\b|\bthe program does not\b|leads the program|application workspace/i.exec(text)?.[0] ?? null, name).toBeNull();
  expect(text, name).not.toMatch(/\bAI[- ]generated\b|digital twin|claude\.ai/i);
};
const packLessons = (id: string) => (portedCourse(id)!.course as PackCourse).lessons;
const visible = (markup: string) => markup.replace(/<[^>]+>/g, " ");

describe("courses and lessons moved from the original One DSD app (zone retirement phase 2, part B)", () => {
  it("knows every course the original app answers and what happens to each", () => {
    expect(COURSE_INDEX).toHaveLength(712);
    const count = (status: string) => COURSE_INDEX.filter(entry => entry.status === status).length;
    expect([count("redirect"), count("ported"), count("tribal-referral")]).toEqual([635, 73, 4]);
    expect(Object.keys(COURSE_REDIRECTS)).toHaveLength(635);
    expect(COURSE_INDEX.filter(entry => entry.kind === "rise")).toHaveLength(26);
    for (const entry of COURSE_INDEX.filter(item => item.status === "ported")) {
      const found = portedCourse(entry.id);
      expect(found, entry.id).toBeDefined();
      const ids = found!.kind === "rise" ? riseLessons(found!.course).map(item => item.id) : found!.course.lessons.map(item => item.id);
      expect(ids, entry.id).toEqual(entry.lessons);
    }
    expect(portedCourse("../../package")).toBeUndefined();
  });

  it("checks the redirect mapping against the generated catalog and the media manifest against the course data", () => {
    expect(execFileSync(process.execPath, ["scripts/zone/check-course-redirects.mjs"], { encoding: "utf8" })).toContain("635 courses");
    expect(execFileSync(process.execPath, ["scripts/zone/course-media-manifest.mjs", "--check"], { encoding: "utf8" })).toContain("584 media files");
  });

  it("sends courses already published here in full, and their lessons, to their resource pages", async () => {
    const [id, target] = Object.entries(COURSE_REDIRECTS).find(([, value]) => Object.keys(value.lessons).length > 1)!;
    const [lessonId, lessonSlug] = Object.entries(target.lessons)[0];
    expect(await redirectOf(id)).toBe(`/r/${target.slug}`);
    expect(await redirectOf(id, lessonId)).toBe(`/r/${lessonSlug}`);
    expect(await redirectOf(id, "no-such-lesson")).toBe(`/r/${target.slug}`);
    expect(courseRedirectHref("cultural-humility-vs-checklist")).toBeUndefined();
    expect(await redirectOf("cultural-intelligence-tribal")).toBe("/learn/tribal-referral");
    expect(await redirectOf("ipe-20-tribal-sovereignty", "anything")).toBe("/learn/tribal-referral");
    expect(await redirectOf("no-such-course")).toContain("NEXT_HTTP_ERROR_FALLBACK;404");
    expect(await redirectOf("cultural-humility-vs-checklist", "no-such-lesson")).toContain("404");
    // The resource page offers "Open the interactive lesson" only where that lesson is a page here.
    expect(isPortedLesson(`/courses/${id}/${lessonId}`)).toBe(false);
    expect(isPortedLesson("/courses/cultural-humility-vs-checklist/hu-both")).toBe(true);
  });

  it("copies the original app's course redirects", async () => {
    const all = zoneRedirects();
    const find = (source: string) => all.find(rule => rule.source === source)?.destination;
    expect(find("/courses/dc-s49-tribal-data-sovereignty")).toBe("/learn/tribal-referral");
    expect(find("/library/course-dc-s49-tribal-data-sovereignty")).toBe("/learn/tribal-referral");
    expect(find("/courses/dc-s99-responsible-use-of-ai-tools-at-work")).toBe("/learn");
    expect(find("/courses/cultural-intelligence-workshop")).toBe("/courses/cv-understanding-your-lens");
    expect(find("/courses")).toBe("/learn?browse=all");
    expect(find("/ci/:id")).toBe("/courses/cultural-intelligence-:id");
    expect(find("/courses/self-directed-:number([FIA][0-2][0-9])")).toBe("/learning/self-directed/index.html?course=:number");
    // The specific Tribal rule comes before the general /library/course-:id rule.
    expect(all.findIndex(rule => rule.source === "/library/course-dc-s49-tribal-data-sovereignty")).toBeLessThan(all.findIndex(rule => rule.source === "/library/course-:id"));
    for (const unit of ["dhs", "dsd"] as const) {
      as(unit);
      const rules = await nextConfig.redirects!();
      expect(rules.some(rule => rule.source === "/courses/dc-s49-tribal-data-sovereignty"), unit).toBe(true);
    }
    expect(Object.keys(nextConfig.outputFileTracingIncludes ?? {})).toEqual(expect.arrayContaining(["/courses/[courseId]", "/courses/[courseId]/[lessonId]"]));
  });

  for (const unit of ["dhs", "dsd"] as const) it(`renders a course and a lesson in the shared layout on ${unit}`, async () => {
    as(unit);
    const overview = await course("cultural-humility-vs-checklist");
    expect(overview).toContain("<h1>Cultural Humility vs. a Checklist</h1>");
    expect(overview).toContain("Course outline");
    expect(overview).toContain('href="/courses/cultural-humility-vs-checklist/hu-both"');
    expect(overview).toContain("Start learning");
    expect((await courseTitle({ params: Promise.resolve({ courseId: "cultural-humility-vs-checklist" }) })).title).toBe("Cultural Humility vs. a Checklist");
    const first = await lesson("cultural-humility-vs-checklist", "hu-both");
    expect(first).toMatch(/<h1 id="[^"]+">[^<]+<\/h1>/);
    expect(first).toContain('aria-label="Lesson navigation"');
    expect(first).toContain('href="/courses/cultural-humility-vs-checklist/hu-sheet"');
    expect(first).toContain("Lesson 1 of 4");
    expect(first).toContain("saved only in this browser");
    const last = await lesson("cultural-humility-vs-checklist", packLessons("cultural-humility-vs-checklist").at(-1)!.id);
    expect(last).toContain("Previous lesson");
    expect(last).toContain("Back to Cultural Humility vs. a Checklist");
    expect((await lessonTitle({ params: Promise.resolve({ courseId: "cultural-humility-vs-checklist", lessonId: "hu-both" }) })).title).toMatch(/ · Cultural Humility vs\. a Checklist$/);

    const rise = await course("bf-01-most-things-can-be-worked-out");
    expect(rise).toContain('class="rise"');
    expect(rise).toContain('aria-label="Course outline"');
    expect(rise).toContain('href="/courses/bf-01-most-things-can-be-worked-out/bf-01-1"');
    const riseLesson = await lesson("bf-01-most-things-can-be-worked-out", "bf-01-2");
    expect(riseLesson).toContain("Lesson 2 of");
    expect(riseLesson).toContain('aria-label="Course lessons"');
    expect(riseLesson).toContain('aria-current="page"');
    expect(riseLesson).toContain("Previous lesson");
    expect(riseLesson).toContain("Read the narration");
  });

  it("keeps knowledge checks, situations and transcripts in the lessons", async () => {
    as("dsd");
    const withCheck = COURSE_INDEX.flatMap(entry => {
      const found = entry.status === "ported" ? portedCourse(entry.id) : undefined;
      return found?.kind === "pack" ? found.course.lessons.filter(item => item.blocks.some(block => block.type === "knowledgeCheck")).map(item => [entry.id, item.id]) : [];
    })[0];
    expect(await lesson(withCheck[0], withCheck[1])).toContain("Check answer");
    const video = await lesson("ls-01-authoritarian", riseLessons(portedCourse("ls-01-authoritarian")!.course as RiseCourse).find(item => item.video)!.id);
    expect(video).toContain("<video");
    expect(video).toContain("Read the transcript");
    expect(video).toContain('kind="captions"');
  });

  it("labels courses written for the Disability Services Division on One DHS only", async () => {
    as("dhs");
    expect(await course("dc-t1-what-makes-a-dsd-team-inclusive")).toContain(DSD_LABEL);
    expect(await lesson("dc-t1-what-makes-a-dsd-team-inclusive", packLessons("dc-t1-what-makes-a-dsd-team-inclusive")[0].id)).toContain(DSD_LABEL);
    expect(await course("dc-s3-equity-vs-equality")).toContain(DSD_LABEL);
    expect(await course("cultural-humility-vs-checklist")).not.toContain(DSD_LABEL);
    as("dsd");
    expect(await course("dc-t1-what-makes-a-dsd-team-inclusive")).not.toContain(DSD_LABEL);
    expect(await course("dc-s3-equity-vs-equality")).not.toContain(DSD_LABEL);
  });

  it("never calls the site a program in any moved course or lesson", async () => {
    for (const unit of ["dhs", "dsd"] as const) {
      as(unit);
      for (const entry of COURSE_INDEX.filter(item => item.status === "ported")) {
        plainNaming(visible(await course(entry.id)), `${unit} ${entry.id}`);
        if (unit === "dsd") for (const id of entry.lessons) plainNaming(visible(await lesson(entry.id, id)), `${entry.id}/${id}`);
      }
    }
    const referral = await html(createElement(TribalReferral));
    expect(referral).toContain("<h1>Native American and Tribal-specific guidance</h1>");
    expect(referral).toContain('href="/support"');
  });
});

describe("course media through one configurable base", () => {
  it("keeps the original address until a base is set, then uses the bucket route", () => {
    expect(courseMediaBase({})).toBe("");
    expect(courseMediaSrc("/images/covers/x.webp?v=still", "")).toBe("/images/covers/x.webp?v=still");
    expect(courseMediaSrc("/learning-media/rise/bf/1/narration.mp3", "/media/zone")).toBe("/media/zone/learning-media/rise/bf/1/narration.mp3");
    expect(courseMediaSrc("/images/covers/x.webp?v=still", "/media/zone/")).toBe("/media/zone/images/covers/x.webp");
    expect(courseMediaSrc("https://example.org/a.jpg", "/media/zone")).toBe("https://example.org/a.jpg");
    expect(courseMediaSrc("/courses/x", "/media/zone")).toBe("/courses/x");
    expect(courseMediaSrc(undefined, "/media/zone")).toBeUndefined();
    expect(courseMediaKey("/images/cast/C1.webp")).toBe("zone/images/cast/C1.webp");
    expect(courseMediaKey("/r/slug")).toBeUndefined();
  });

  it("serves only manifest-shaped keys from the bucket", () => {
    expect(mediaKey(["zone", "images", "cast", "C1.webp"])).toBe("zone/images/cast/C1.webp");
    expect(mediaKey(["zone", "learning-media", "rise", "bf-01", "bf-01-1", "narration.mp3"])).toBe("zone/learning-media/rise/bf-01/bf-01-1/narration.mp3");
    expect(mediaKey(["zone", "images", "..", "secret.webp"])).toBeNull();
    expect(mediaKey(["zone", "data", "x.webp"])).toBeNull();
    expect(mediaKey(["zone", "images", "x.env"])).toBeNull();
    for (const file of manifest.files) expect(mediaKey(file.key.split("/")), file.key).toBe(file.key);
    expect(manifest.count).toBe(manifest.files.length);
    expect(manifest.files.every(file => file.key === `zone${file.path}` && file.source === `public${file.path}`)).toBe(true);
  });

  it("shows pictures and players through the base and keeps the words", async () => {
    vi.stubEnv("NEXT_PUBLIC_COURSE_MEDIA_BASE", "/media/zone");
    as("dsd");
    const page = await course("cultural-humility-vs-checklist");
    expect(page).toContain('src="/media/zone/images/covers/cultural-humility-professional-conversation.webp"');
    vi.stubEnv("NEXT_PUBLIC_COURSE_MEDIA_BASE", "");
    expect(await course("cultural-humility-vs-checklist")).toContain('src="/images/covers/cultural-humility-professional-conversation.webp"');
    expect(await course("cw-everyday-norms")).toContain("Read the conversation");
  });
});
