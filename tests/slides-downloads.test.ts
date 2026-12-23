/**
 * Files a learner takes away (docs/SLIDE-FORMAT.md, "Downloads"). A document an author adds is offered at once, under
 * More; a button on a slide can hand it over; and on the learner's computer it has a name a person knows. Whether a
 * browser really saves it, from a web server, from a folder and in a learning system, is scripts/slides/check-player.mjs
 * and check-packages.mjs.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { EditorApi, TabId } from "../components/slide-builder/context";
import { SidePanel } from "../components/slide-builder/side";
import { ADD_KINDS, addKindName, allSlides, apply, findSlide, locate, mediaNames, mediaUse, type Applied, type Change } from "../lib/slides/draft";
import { learnerCourse, type LearnerCourse } from "../lib/slides/learner";
import { memoryHost } from "../lib/slides/memory-host";
import { PREVIEW_SCRIPT } from "../lib/slides/preview";
import { ACTION_KINDS, actionKinds, defaultAction, describeAction } from "../lib/slides/rules";
import { checkSlideCourse, FORMAT, VERSION, type ActionRule, type MediaItem, type SlideCourse, type SlideObject } from "../lib/slides/schema";
import { mediaWithFiles, SLIDE_KIT, slidePackages, type SlideKit } from "../scripts/courses/package/slides";
import { exampleCourse, loadPlayer } from "./slides-player-scripts";

type Button = Extract<SlideObject, { kind: "button" }>;
const WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const SLIDE = "slidesumm1", GUIDE = "dlguide001", GUIDE_FILE = "mguidedoc1";
/** A Word document as the program hands it over once an author has chosen it. */
const sheet: Omit<MediaItem, "id"> = { kind: "document", src: `bucket:${"5e".repeat(32)}.docx`, type: WORD, bytes: 164383, title: "Equity Analysis Planning Sheet" };
const photo: Omit<MediaItem, "id"> = { kind: "picture", src: `bucket:${"a1".repeat(32)}.webp`, type: "image/webp", bytes: 9000, width: 800, height: 600, alt: "A field." };

function seeded(seed = 7) {
  let s = seed;
  return (limit: number) => { s = (s * 1103515245 + 12345) % 2147483648; return s % limit; };
}
const options = () => ({ random: seeded(), used: new Set<string>() });
function ok(result: Applied) {
  if (!result.ok) throw new Error(`Refused: ${result.problem}`);
  expect(checkSlideCourse(result.course)).toMatchObject({ ok: true });
  return result;
}
const make = (course: SlideCourse, change: Change) => ok(apply(course, change, options()));
function refused(course: SlideCourse, change: Change): string {
  const result = apply(course, change, options());
  expect(result.ok).toBe(false);
  return (result as { problem: string }).problem;
}
const problems = (course: SlideCourse) => { const checked = checkSlideCourse(course); return checked.ok ? [] : checked.problems; };
const buttonOf = (course: SlideCourse, id: string) => allSlides(course).map(slide => locate(slide, id)).find(Boolean)!.object as Button;
const learner = (course: SlideCourse) => learnerCourse(course, { src: item => `media/${item.id}.${item.src!.split(".").pop()}`, cues: () => [] });
/** The example course, whose last slide has a button that hands over its guide; and the same course without that button. */
const GET = "s10getbtn1";
const without = () => { const course = structuredClone(exampleCourse()), { slide } = findSlide(course, SLIDE)!; slide.objects = slide.objects.filter(object => object.id !== GET); return course; };

describe("a download in the format", () => {
  it("can be what a button does, and is one of the course's own", () => {
    expect(buttonOf(exampleCourse(), GET).when).toEqual([{ then: [{ do: "download", file: GUIDE }] }]);
    expect(problems(exampleCourse())).toEqual([]);
    expect(problems({ ...exampleCourse(), downloads: [] }).join(" ")).toContain("The action downloads file dlguide001, which is not one of the course's downloads.");
  });

  it("goes to the learner under its title, with its ending, in a name Windows takes", () => {
    const nameOf = (title: string) => { const course = structuredClone(exampleCourse()); course.downloads[0].title = title; return learner(course).downloads[0].fileName; };
    expect(nameOf("Leadership styles guide")).toBe("Leadership-styles-guide.docx");
    expect(nameOf("What to ask: a guide?")).toBe("What-to-ask-a-guide.docx");
    expect(nameOf("Plans/budgets")).toBe("Plans-budgets.docx");
    expect(nameOf("دليل القيادة")).toBe("دليل-القيادة.docx");
    expect(nameOf("Budget - draft")).toBe("Budget-draft.docx");
    expect(nameOf("Guide.docx")).toBe("Guide.docx");
    expect(nameOf("???")).toBe("Download.docx");
  });
});

describe("a download in a package", () => {
  const kit = Object.fromEntries(Object.keys(SLIDE_KIT).map(name => [name, new Uint8Array([1])])) as SlideKit;
  /** The files of both packages, and where the course's data says each download is. */
  const packed = (course: SlideCourse) => {
    const media = new Map(mediaWithFiles(course).map(item => [item.id, item.kind === "captions" ? new TextEncoder().encode("WEBVTT\n\n00:00.000 --> 00:01.000\nWords.\n") : new Uint8Array([2])]));
    const made = slidePackages({ file: { format: FORMAT, version: VERSION, course }, media, kit });
    const text = (name: string) => new TextDecoder().decode(made.scorm.find(entry => entry.name === name)!.data);
    const given: LearnerCourse = JSON.parse(text("slide-player/course-data.js").replace(/^window\.SLIDE_COURSE = /, "").replace(/;\n$/, ""));
    return { web: made.web.map(entry => entry.name), scorm: made.scorm.map(entry => entry.name), manifest: text("imsmanifest.xml"), at: given.downloads.map(entry => given.media.find(item => item.id === entry.media)!.src) };
  };
  const titled = (...titles: string[]) => {
    const course = structuredClone(exampleCourse()), guide = course.media.find(item => item.id === GUIDE_FILE)!;
    titles.forEach((_, n) => { if (n) course.media.push({ ...guide, id: `mguidedoc${n + 1}` }); });
    course.downloads = titles.map((title, n) => ({ id: `dlguide00${n + 1}`, title, media: `mguidedoc${n + 1}` }));
    return course;
  };

  it("is kept under its own name, the one a copy opened from a folder saves it as", () => {
    const made = packed(exampleCourse());
    expect(made.at).toEqual(["downloads/Leadership-styles-guide.docx"]);
    for (const names of [made.web, made.scorm]) {
      expect(names).toContain("downloads/Leadership-styles-guide.docx");
      expect(names.filter(name => name.includes(GUIDE_FILE))).toEqual([]);
    }
    expect(made.manifest).toContain('<file href="downloads/Leadership-styles-guide.docx"/>');
  });

  it("has a name every learning system takes, and no two have the same", () => {
    expect(packed(titled("Guía de liderazgo (Español)", "Hướng dẫn & hỏi đáp", "دليل")).at).toEqual(["downloads/Guia-de-liderazgo-Espanol.docx", "downloads/Huong-dan-hoi-dap.docx", "downloads/Download.docx"]);
    expect(packed(titled("Guide", "guide", "Guide")).at).toEqual(["downloads/Guide.docx", "downloads/guide-2.docx", "downloads/Guide-3.docx"]);
    const [long] = packed(titled("A guide to leading a team with care ".repeat(3).trim())).at;
    expect(long.length).toBeLessThanOrEqual("downloads/".length + 60 + ".docx".length);
    expect(long).toMatch(/^downloads\/A-guide-to-leading-a-team-with-care-[\w-]*\w\.docx$/);
  });
});

describe("a download in the player", () => {
  type Engine = { newVisit(course: LearnerCourse): unknown; selectButton(button: { id: string; when: ActionRule[] }, visit: unknown, place: unknown): unknown[]; marksViewed(button: { when: ActionRule[] }): boolean };
  const engine = loadPlayer<Engine>(["newVisit", "selectButton", "marksViewed"]);

  it("is handed over when its button is selected, and leaves no Viewed mark", () => {
    const button = buttonOf(exampleCourse(), GET);
    expect(engine.selectButton(button, engine.newVisit(learner(exampleCourse())), { slides: [SLIDE], index: 0 })).toEqual([{ kind: "download", file: GUIDE }]);
    expect(engine.marksViewed(button)).toBe(false);
  });
});

describe("a document in the course", () => {
  it("is offered to learners as soon as it is added; a picture is not", () => {
    const added = make(exampleCourse(), { do: "add-media", item: sheet });
    expect(added.course.downloads.slice(1)).toEqual([{ id: expect.any(String), title: "Equity Analysis Planning Sheet", media: added.created }]);
    expect(added.label).toBe("Added Equity Analysis Planning Sheet to the course media. Learners find it under More");
    // The same file again is the same document, offered once.
    const again = make(added.course, { do: "add-media", item: sheet });
    expect([again.created, again.course.downloads.length, again.course.media.length]).toEqual([added.created, 2, added.course.media.length]);
    expect(make(exampleCourse(), { do: "add-media", item: photo }).course.downloads).toHaveLength(1);
  });

  it("has one title, for the author and for learners; an empty one leaves learners the last", () => {
    const renamed = make(exampleCourse(), { do: "edit-media", media: GUIDE_FILE, title: "A guide to leading" }).course;
    expect([renamed.media.find(item => item.id === GUIDE_FILE)!.title, renamed.downloads[0].title]).toEqual(["A guide to leading", "A guide to leading"]);
    const cleared = make(renamed, { do: "edit-media", media: GUIDE_FILE, title: null }).course;
    expect(cleared.downloads[0].title).toBe("A guide to leading");
    expect(make(cleared, { do: "edit-media", media: GUIDE_FILE, title: "G" }).course.downloads[0].title).toBe("G");
  });

  it("is told apart from another of the same title by its kind", () => {
    const word = make(exampleCourse(), { do: "add-media", item: sheet }), pdf = make(word.course, { do: "add-media", item: { ...sheet, src: `bucket:${"7f".repeat(32)}.pdf`, type: "application/pdf" } });
    const names = mediaNames(pdf.course);
    expect([names.get(word.created!), names.get(pdf.created!)]).toEqual(["Equity Analysis Planning Sheet (Word)", "Equity Analysis Planning Sheet (PDF)"]);
  });

  it("is in use while a button hands it over; once none does, it goes from the course and from More together", () => {
    expect(mediaUse(exampleCourse(), GUIDE_FILE)).toBe(1);
    expect(refused(exampleCourse(), { do: "remove-media", media: GUIDE_FILE })).toContain("Leadership styles guide");
    expect(mediaUse(without(), GUIDE_FILE)).toBe(0);
    const removed = make(without(), { do: "remove-media", media: GUIDE_FILE }).course;
    expect([removed.downloads, removed.media.some(item => item.id === GUIDE_FILE)]).toEqual([[], false]);
  });
});

describe("a Download button", () => {
  it("is offered beside the other buttons, and hands over a document the course has", () => {
    expect(ADD_KINDS.indexOf("download")).toBe(ADD_KINDS.indexOf("button") + 1);
    expect(addKindName("download")).toBe("Download button");
    const added = make(exampleCourse(), { do: "add-object", slide: SLIDE, kind: "download", media: GUIDE_FILE });
    expect(buttonOf(added.course, added.created!)).toMatchObject({ kind: "button", label: "Download Leadership styles guide (Word)", style: "primary", when: [{ then: [{ do: "download", file: GUIDE }] }] });
    expect(added.course.downloads).toHaveLength(1);
    expect(refused(exampleCourse(), { do: "add-object", slide: SLIDE, kind: "download" })).toBeTruthy();
    expect(refused(exampleCourse(), { do: "add-object", slide: SLIDE, kind: "download", media: exampleCourse().media.find(item => item.kind === "picture")!.id })).toBeTruthy();
  });

  it("comes with a file from the author's computer in one step: kept, offered under More and on the slide", () => {
    const added = make(exampleCourse(), { do: "use-document", slide: SLIDE, item: sheet });
    const file = added.course.downloads[1];
    expect(added.course.media.find(item => item.id === file.media)).toMatchObject({ kind: "document", title: "Equity Analysis Planning Sheet" });
    expect(buttonOf(added.course, added.created!)).toMatchObject({ label: "Download Equity Analysis Planning Sheet (Word)", when: [{ then: [{ do: "download", file: file.id }] }] });
    expect(added.select).toEqual([added.created]);
    // A second button for the same file adds a button and nothing else.
    const second = make(added.course, { do: "use-document", slide: "slidewelc1", item: sheet });
    expect([second.course.media.length, second.course.downloads.length]).toEqual([added.course.media.length, 2]);
    expect(refused(exampleCourse(), { do: "use-document", slide: SLIDE, item: photo })).toBe("Choose a document: a PDF, Word, Excel or PowerPoint file. Nothing was changed.");
  });

  it("offers under More a document the course held but learners could not reach", () => {
    const added = make({ ...without(), downloads: [] }, { do: "add-object", slide: SLIDE, kind: "download", media: GUIDE_FILE });
    expect(added.course.downloads).toEqual([{ id: expect.any(String), title: "Leadership styles guide", media: GUIDE_FILE }]);
  });

  it("is as wide as its words, and a very long title is left out of them", () => {
    const widthOf = (title: string) => { const added = make(exampleCourse(), { do: "use-document", slide: SLIDE, item: { ...sheet, title } }); const { box, label } = buttonOf(added.course, added.created!); return { w: box.w, label }; };
    expect(widthOf("A").w).toBeGreaterThanOrEqual(320);
    expect(widthOf("Equity Analysis Planning Sheet for the whole team").w).toBeGreaterThan(widthOf("Equity Analysis Planning Sheet").w);
    expect(widthOf("A".repeat(110))).toEqual({ w: 320, label: "Download (Word)" });
  });
});

describe("the action in the editor", () => {
  it("is offered once the course has a file to hand over, and says which in words", () => {
    const course = exampleCourse(), slide = findSlide(course, SLIDE)!.slide;
    expect(ACTION_KINDS).toContain("download");
    expect(defaultAction("download", course, slide)).toEqual({ do: "download", file: GUIDE });
    expect(describeAction({ do: "download", file: GUIDE }, course, slide)).toBe("download “Leadership styles guide (Word)”");
    const none = { ...without(), downloads: [] };
    expect(defaultAction("download", none, slide)).toBeNull();
    expect(actionKinds(none, slide)).not.toContain("download");
  });
});

describe("the editor's screens", () => {
  /** One tab beside the canvas, drawn by itself for the example's last slide, with some objects selected. */
  function tab(id: TabId, course: SlideCourse, selection: string[] = []): string {
    const nothing = () => undefined;
    const api = {
      course, slide: findSlide(course, SLIDE)!.slide, selection, select: nothing, editingPanel: null, setEditingPanel: nothing, hiddenWhileEditing: new Set(), toggleHidden: nothing,
      change: () => null, typed: () => null, done: nothing, announce: nothing, openSlide: nothing, host: memoryHost(), media: { address: (src: string) => src, library: async () => [], adding: "window" },
      numbers: false, setNumbers: nothing, narrationTarget: "", setNarrationTarget: nothing,
    } as unknown as EditorApi;
    return renderToStaticMarkup(createElement(SidePanel, { api, tab: id, setTab: nothing, order: [] }));
  }

  it("offers a Download button among the objects to add, and says which file a button hands over", () => {
    expect(tab("objects", exampleCourse())).toContain('<option value="download">Download button</option>');
    const fields = tab("properties", exampleCourse(), [GET]);
    expect(fields).toContain('<option value="download" selected="">Download a file</option>');
    expect(fields).toContain(`<option value="${GUIDE}" selected="">Leadership styles guide (Word)</option>`);
  });

  it("says in Course media whether learners can reach a document", () => {
    const line = (course: SlideCourse, id: string) => new RegExp(`<li data-media="${id}">.*?</li>`, "s").exec(tab("media", course))![0];
    expect(line(exampleCourse(), GUIDE_FILE)).toContain("Leadership styles guide (Word)");
    expect(line(exampleCourse(), GUIDE_FILE)).toContain("Learners find it under More, in Downloads and links.");
    const hidden = line({ ...without(), downloads: [] }, GUIDE_FILE);
    expect(hidden).toContain("Learners cannot reach it yet. Add a Download button for it in the Objects tab.");
    const picture = line(exampleCourse(), exampleCourse().media.find(item => item.kind === "picture")!.id);
    expect(picture).not.toMatch(/Learners/);
  });
});

describe("the preview in the desktop program, which saves nothing", () => {
  it("stops a download, and tells the builder around it of each press", () => {
    let press = (_: unknown) => {};
    const told: boolean[] = [], page = { documentElement: { dataset: {} }, querySelector: () => null, addEventListener: (type: string, act: typeof press, first: boolean) => { if (type === "click" && first) press = act; } };
    const parent = { slideBuilderPreview: () => ({ course: { id: "a", title: "A course" }, start: "s", view: "slide", pressed: (download: boolean) => { told.push(download); } }) };
    new Function("window", "document", PREVIEW_SCRIPT)({ parent }, page);
    const stopped = (on: string) => { let stop = false; press({ target: { closest: (what: string) => (what === on ? {} : null) }, preventDefault: () => { stop = true; } }); return stop; };
    expect([stopped("a[download]"), stopped("button")]).toEqual([true, false]);
    expect(told).toEqual([true, false]);
  });
});
