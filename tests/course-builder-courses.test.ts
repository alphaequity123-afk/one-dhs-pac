import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BuilderContext } from "@/components/course-builder/context";
import { CopyDialog, Courses, Versions, versionName, type CoursesProps } from "@/components/course-builder/courses";
import { Outline } from "@/components/course-builder/outline";
import { apply, newCourse, type Draft } from "@/lib/courses/builder/draft";
import { addCourse, CHANGED_MESSAGE, keepVersion, markDownloaded, memoryStore, ONE_COURSE_MESSAGE, ROOM_MESSAGE, type CourseRecord } from "@/lib/courses/builder/store";

/** The builder's start page, Your courses (components/course-builder/courses.tsx), drawn on the server. */
const nothing = () => undefined;
const page = (props: Partial<CoursesProps> & { courses: CourseRecord[] }) => renderToStaticMarkup(createElement(Courses, {
  mode: "kept", room: false, onStart: nothing, onOpenFile: nothing, onToolkit: nothing, onOpen: nothing, onDownload: nothing, onCopy: nothing, onVersions: nothing, onDelete: nothing, say: nothing, ...props,
}));
/** What a screen reader reads for a piece of markup: its words, without the tags. */
const words = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map(m => words(m[1]));
const items = (html: string) => [...html.matchAll(/<li class="cb-course">(.*?)<\/li>/g)].map(m => m[1]);

async function two() {
  const store = memoryStore();
  const first = await addCourse(store, newCourse("Meeting a new colleague"), "course-first", Date.UTC(2026, 11, 21, 15));
  let second = await addCourse(store, newCourse("Plain words & short sentences"), "course-second", Date.UTC(2026, 11, 22, 9));
  // Downloaded, then changed: marked.
  second = (await markDownloaded(store, second.id, "an earlier file"))!;
  return { store, first, second, courses: await store.list() };
}

describe("Your courses", () => {
  it("gives each course a heading, its lessons and when it last changed", async () => {
    const { courses } = await two();
    const html = page({ courses });
    expect(html).toContain('<h2 id="cb-courses-title">Your courses</h2>');
    expect([...html.matchAll(/<h3 id="cb-course-[^"]+">(.*?)<\/h3>/g)].map(m => words(m[1]))).toEqual(["Plain words & short sentences", "Meeting a new colleague"]);
    expect(html).toContain("1 lesson. Last changed ");
  });

  it("names the course in every button it has", async () => {
    const { courses } = await two();
    const html = page({ courses });
    const listed = items(html);
    expect(listed).toHaveLength(2);
    for (const [i, item] of listed.entries()) {
      const names = buttons(item);
      expect(names.map(name => name.split(" ").slice(0, 2).join(" "))).toEqual(["Open " + courses[i].title.split(" ")[0], "Download the", "Make a", "Versions of", "Delete " + courses[i].title.split(" ")[0]]);
      for (const name of names) expect(name).toContain(courses[i].title);
    }
  });

  it("says when a course has changed since its course file was last downloaded", async () => {
    const { courses } = await two();
    const [changed, never] = items(page({ courses }));
    expect(changed).toContain(CHANGED_MESSAGE);
    expect(never).not.toContain(CHANGED_MESSAGE);
  });

  it("offers three ways in: a new course, a course file, and a copy of the Toolkit course", async () => {
    const html = page({ courses: [] });
    expect(html).toContain("No course is kept here yet.");
    expect(html).toContain('<label for="cb-new-title">Course title</label>');
    expect(html).toContain(">Start the course</button>");
    expect(html).toContain("Open a course file<input type=\"file\"");
    expect(html).toContain(">Open the Equity Analysis Toolkit course</button>");
  });

  it("says when this browser keeps one course, or is short of room", () => {
    expect(page({ courses: [] })).not.toContain(ONE_COURSE_MESSAGE);
    expect(page({ courses: [], mode: "one" })).toContain(ONE_COURSE_MESSAGE);
    expect(page({ courses: [], room: true })).toContain(ROOM_MESSAGE);
  });

  it("no longer asks to replace the course being written", async () => {
    const { courses } = await two();
    expect(page({ courses })).not.toContain("Replace the course you are writing?");
    for (const file of ["components/course-builder/builder.tsx", "components/course-builder/courses.tsx", "components/course-builder/dialogs.tsx"]) {
      expect(readFileSync(file, "utf8"), file).not.toContain("Replace the course you are writing?");
    }
  });
});

describe("a course's versions", () => {
  it("lists each version by name, or as kept automatically, with its time and size, and names it in every button", async () => {
    const { store, first } = await two();
    await keepVersion(store, first, { name: "Before review" }, Date.UTC(2026, 11, 21, 16));
    await keepVersion(store, first, { reason: "restore" }, Date.UTC(2026, 11, 21, 17));
    const versions = await store.listVersions(first.id);
    const html = renderToStaticMarkup(createElement(Versions, {
      course: first, versions, undo: null, status: "", onClose: nothing, onKeep: nothing, onRestore: nothing, onUndo: nothing, onDownload: nothing, onDelete: nothing,
    }));
    expect(html).toContain('<dialog class="cb-dialog" aria-labelledby="cb-versions-title">');
    expect(html).toContain("Versions of “Meeting a new colleague”");
    expect(html).toContain('<label for="cb-version-name">Name for this version (optional)</label>');
    expect(html).toContain(">Keep this version</button>");
    expect(versions.map(versionName)).toEqual(["Kept automatically, before a restore", "Before review"]);
    const listed = [...html.matchAll(/<li class="cb-version">(.*?)<\/li>/g)].map(m => m[1]);
    expect(listed).toHaveLength(2);
    for (const [i, item] of listed.entries()) {
      expect(item).toContain("1 lesson, 1 block.");
      const names = buttons(item);
      expect(names.map(name => name.split(" ")[0])).toEqual(["Restore", "Download", "Delete"]);
      for (const name of names) expect(name).toContain(versionName(versions[i]));
    }
    expect(html).not.toContain("Undo the restore");
    // The rest of the page is set aside while the panel is open, so the panel announces what happens in it.
    expect(html).toContain('<p class="cb-status" role="status" aria-live="polite"></p>');
  });

  it("offers the copy's title, the course's own with (copy) after it", async () => {
    const { first } = await two();
    const html = renderToStaticMarkup(createElement(CopyDialog, { course: first, onClose: nothing, onCopy: () => "" }));
    expect(html).toContain('<dialog class="cb-dialog" aria-labelledby="cb-copy-title">');
    expect(html).toContain('value="Meeting a new colleague (copy)"');
    expect(html).toContain(">Make the copy</button>");
  });
});

describe("course details", () => {
  const details = (draft: Draft) => renderToStaticMarkup(createElement(BuilderContext.Provider, {
    value: { draft, media: { photos: [], recordings: [], portraits: [], downloads: [] }, edit: () => ({ ok: true, message: "", draft }), say: nothing, files: {}, addOwn: async () => ({ ok: false as const, message: "" }) },
  }, createElement(Outline, { onOpen: nothing, onDelete: nothing })));

  it("counts the title's characters, and notes a title a catalog or package would cut", () => {
    const short = details(newCourse("Meeting a new colleague"));
    expect(short).toContain("23 characters.");
    expect(short).not.toContain("100 characters");
    const long = details(newCourse("A".repeat(120)));
    expect(long).toContain("120 characters.");
    expect(long).toContain("Some learning system catalogs cut titles longer than 100 characters");
    const longest = details(newCourse("A".repeat(210)));
    expect(longest).toContain("200 characters");
  });

  it("says beside each part where a learner sees it", () => {
    const html = details(newCourse("Meeting a new colleague"));
    expect(html).toContain("Short name for the cover and lesson list<span class=\"cb-optional\"> (optional)</span>");
    expect(html).toContain("Shown under Learning objectives.");
    expect(html).toContain("Shown under Sources and further reading.");
    expect(html).toContain("Shown under About the course.");
  });

  it("asks which application the course is for: One DSD to begin with, One DHS the only other choice", () => {
    const draft = newCourse("Meeting a new colleague");
    const radios = (markup: string) => [...markup.matchAll(/<input type="radio"[^>]*name="[^"]*-for"[^>]*>/g)].map(m => [/value="(\w+)"/.exec(m[0])![1], /checked/.test(m[0])]);
    const html = details(draft);
    expect(html).toContain("<legend>Application this course is for</legend>");
    expect(radios(html)).toEqual([["dsd", true], ["dhs", false]]);
    // Each choice says what a learner will see: the words at the top, and where links to the application open.
    expect(html).toContain("The published course says One DSD, Disability Services Division at the top, and its links to the application open dsd.peopleaccessculture.com.");
    expect(html).toContain("The published course says One DHS, People, Access and Culture at the top, and its links to the application open dhs.peopleaccessculture.com.");
    const dhs = apply(draft, { type: "set", target: { at: "course" }, path: ["application"], value: "dhs" }).draft;
    expect(dhs.course.application).toBe("dhs");
    expect(radios(details(dhs))).toEqual([["dsd", false], ["dhs", true]]);
    // One DSD is what a course is for when it says nothing, so choosing it again leaves the course file as it was.
    const back = apply(dhs, { type: "set", target: { at: "course" }, path: ["application"], value: undefined }).draft;
    expect("application" in back.course && back.course.application !== undefined).toBe(false);
    // There is no third choice, and none can be typed in.
    const other = apply(draft, { type: "set", target: { at: "course" }, path: ["application"], value: "other" });
    expect(other.refused).toMatch(/Nothing was changed\.$/);
    expect(other.draft).toBe(draft);
  });

  it("offers three cover layouts, beside the title to begin with, and no colour or font to choose", () => {
    const draft = newCourse("Meeting a new colleague");
    const html = details(draft);
    expect(html).toContain("<legend>Cover layout</legend>");
    const radios = (markup: string) => [...markup.matchAll(/<input type="radio"[^>]*name="[^"]*-layout"[^>]*>/g)].map(m => [/value="(\w+)"/.exec(m[0])![1], /checked/.test(m[0])]);
    expect(radios(html)).toEqual([["beside", true], ["above", false], ["none", false]]);
    const above = apply(draft, { type: "set", target: { at: "course" }, path: ["coverLayout"], value: "above" }).draft;
    expect(radios(details(above))).toEqual([["beside", false], ["above", true], ["none", false]]);
    expect(html).not.toMatch(/type="color"|font/i);
  });
});
