import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { course as courseSchema, pictureAddress, toolkitCourse, type Block } from "@/lib/courses/schema";
import { apply, BACKGROUNDS, FILE_FORMAT, isStarter, isToAdd, newCourse, openFile, plannedRecording, STARTER, starterBlock, toCourse, toFile, validate, type Action, type Draft, type Kind, type Target } from "@/lib/courses/builder/draft";
import { EVERY_KIND, GROUPS, KINDS, kindEntry, type Field } from "@/lib/courses/builder/kinds";
import { checks, headingLevels, RULE_NAME, titleNotes } from "@/lib/courses/builder/checks";
import { manifest, TITLE_LIMIT } from "@/scripts/courses/package/manifest";
import { BACKGROUND, backgroundCss, contrast } from "@/lib/courses/builder/look";
import { PREVIEW_FILES, previewDocument, previewFiles } from "@/lib/courses/builder/preview";
import { readMedia } from "@/lib/courses/builder/media";

const toolkitText = readFileSync("data/courses/equity-analysis-toolkit.json", "utf8");
const toolkit = JSON.parse(toolkitText);
const open = (value: unknown): Draft => { const opened = openFile(value); if (!opened.ok) throw new Error(opened.problem); return opened.draft; };
const must = (draft: Draft, action: Action): Draft => { const result = apply(draft, action); if (result.refused) throw new Error(result.refused); return result.draft; };
const refused = (draft: Draft, action: Action) => { const result = apply(draft, action); expect(result.draft).toBe(draft); return result.refused ?? ""; };
const fits = (draft: Draft) => courseSchema.safeParse(Object.fromEntries(Object.entries(toCourse(draft)).filter(([name]) => !["full", "scan", "mapping"].includes(name)))).success;
const kinds = Object.keys(EVERY_KIND) as Kind[];

/** A small course with one block of every kind in its first lesson. */
function everyKind(): Draft {
  let draft = newCourse("Welcoming a new colleague");
  const lesson = draft.course.lessons[0].id;
  for (const kind of kinds) draft = must(draft, { type: "addBlock", lesson, index: draft.course.lessons[0].blocks.length, kind });
  return draft;
}

describe("Opening and saving a course in the builder", () => {
  it("opens the Equity Analysis Toolkit course and saves it with nothing lost or changed", () => {
    const draft = open(toolkit);
    const file = toFile(draft);
    expect(file.format).toBe(FILE_FORMAT);
    // The same course, field for field and in the same order, including the parts the builder does not edit.
    expect(JSON.stringify(file.course)).toBe(JSON.stringify(toolkit));
    expect(toolkitCourse.safeParse(file.course).success).toBe(true);
    expect(file.look).toEqual({ backgrounds: {} });
    // Saved to text, opened again and saved again: still the same.
    const again = toFile(open(JSON.parse(JSON.stringify(file, null, 2))));
    expect(JSON.stringify(again.course)).toBe(JSON.stringify(toolkit));
    expect(draft.course.lessons).toHaveLength(14);
    expect(draft.course.lessons.flatMap(l => l.blocks)).toHaveLength(toolkit.lessons.flatMap((l: { blocks: unknown[] }) => l.blocks).length);
  });

  it("keeps an edit to the Toolkit course and leaves everything else as it was", () => {
    const draft = open(toolkit);
    const lesson = draft.course.lessons[2];
    const block = lesson.blocks.find(entry => entry.block.kind === "text")!;
    const edited = must(draft, { type: "set", target: { at: "block", lesson: lesson.id, block: block.key }, path: ["paragraphs", 0], value: "A sentence written in the builder." });
    const saved = toFile(edited).course;
    expect(toolkitCourse.safeParse(saved).success).toBe(true);
    const expected = structuredClone(toolkit);
    const at = lesson.blocks.indexOf(block);
    expected.lessons[2].blocks[at].paragraphs[0] = "A sentence written in the builder.";
    expect(JSON.stringify(saved)).toBe(JSON.stringify(expected));
  });

  it("keeps the cover in the course and each block's background beside it, and reads them back", () => {
    let draft = everyKind();
    const lesson = draft.course.lessons[0];
    draft = must(draft, { type: "background", lesson: lesson.id, block: lesson.blocks[1].key, value: "navy" });
    draft = must(draft, { type: "background", lesson: lesson.id, block: lesson.blocks[3].key, value: "blue" });
    const cover = { base: "/equity-toolkit-player/photos/lesson-01", alt: "A team reviews a proposal together.", width: 3840, height: 2560 };
    draft = must(draft, { type: "cover", photo: cover });
    draft = must(draft, { type: "set", target: { at: "course" }, path: ["shortTitle"], value: "New colleagues" });
    const file = JSON.parse(JSON.stringify(toFile(draft)));
    expect(courseSchema.safeParse(file.course).success).toBe(true);
    expect(JSON.stringify(file.course)).not.toMatch(/background|"key"/);
    // The format has a place for the cover and the short title, so they are part of the course, where a reader of the file expects them.
    expect(file.course.cover).toEqual(cover);
    expect(Object.keys(file.course).slice(0, 4)).toEqual(["title", "shortTitle", "cover", "summary"]);
    expect(file.look).toEqual({ backgrounds: { [lesson.id]: draft.course.lessons[0].blocks.map((_, i) => i === 1 ? "navy" : i === 3 ? "blue" : "white") } });
    const reopened = open(file);
    expect(reopened.course.lessons[0].blocks.map(entry => entry.background)).toEqual(draft.course.lessons[0].blocks.map(entry => entry.background));
    expect(reopened.course.cover).toEqual(cover);
    expect(toFile(reopened)).toEqual(toFile(draft));
    // The cover's description is edited where it is; an empty short title is taken away.
    draft = must(draft, { type: "set", target: { at: "course" }, path: ["cover", "alt"], value: "Two colleagues read a proposal at a table." });
    expect(toCourse(draft).cover?.alt).toBe("Two colleagues read a proposal at a table.");
    draft = must(draft, { type: "set", target: { at: "course" }, path: ["shortTitle"], value: undefined });
    expect("shortTitle" in toCourse(draft)).toBe(false);
    expect(refused(draft, { type: "set", target: { at: "course" }, path: ["cover", "alt"], value: "" })).toMatch(/words/);
    expect("cover" in toCourse(must(draft, { type: "cover", photo: undefined }))).toBe(false);
  });

  it("opens a course file whose cover was kept beside the course, and keeps it in the course", () => {
    const draft = newCourse("Earlier file");
    const cover = { base: "/equity-toolkit-player/photos/lesson-02", alt: "People talk around a meeting table.", width: 3840, height: 2560 };
    const earlier = { format: FILE_FORMAT, version: 1, course: toCourse(draft), look: { cover, backgrounds: {} } };
    const reopened = open(earlier);
    expect(reopened.course.cover).toEqual(cover);
    expect(toFile(reopened).look).toEqual({ backgrounds: {} });
    // The Toolkit course comes with its own cover picture, one file, and keeps it.
    expect(open(toolkit).course.cover).toEqual(toolkit.cover);
  });

  it("refuses a file that is not a course, and says why", () => {
    for (const value of [null, [], "course", { title: "Only a title" }, { format: FILE_FORMAT }]) expect(openFile(value).ok).toBe(false);
    const broken = structuredClone(toolkit);
    broken.lessons[0].introduction.transcript = [];
    const result = openFile(broken);
    expect(result.ok ? "" : result.problem).toMatch(/does not fit the course format/);
  });
});

describe("Writing a course in the builder", () => {
  it("starts a course that already fits the format, and offers every kind of block the format has", () => {
    const draft = newCourse("A new course");
    expect(validate(draft)).toEqual({ ok: true });
    expect(KINDS.map(entry => entry.kind).sort()).toEqual([...kinds].sort());
    expect(new Set(KINDS.map(entry => entry.group))).toEqual(new Set(GROUPS));
    const all = everyKind();
    expect(validate(all)).toEqual({ ok: true });
    expect(all.course.lessons[0].blocks.map(entry => entry.block.kind)).toEqual(["text", ...kinds]);
    // A photograph, recording or document that is still to be added is marked, never passed off as a file.
    const image = starterBlock("image", "x") as Extract<Block, { kind: "image" }>;
    expect(isToAdd(pictureAddress(image.photo))).toBe(true);
    // A spoken introduction is optional, so a new lesson starts without one (owner decision).
    expect(draft.course.lessons[0].introduction).toBeUndefined();
  });

  it("describes every part of every kind, so each can be edited", () => {
    // A table's field edits its column headings and its rows together.
    const keysOf = (field: Field) => field.type === "table" ? [field.key, "columns"] : [field.key];
    const walk = (fields: Field[], value: Record<string, unknown>, where: string) => {
      for (const field of fields) {
        const at = value[field.key];
        if (field.type === "list") {
          expect(Array.isArray(at) || at === undefined, `${where}.${field.key}`).toBe(true);
          const sample = ((at as Record<string, unknown>[] | undefined) ?? [])[0] ?? field.starter();
          walk(field.fields, sample, `${where}.${field.key}`);
        // A mark, a choice of look, an on-or-off part and a portrait leave their part out until the author chooses.
        } else if (!("optional" in field && field.optional) && !["mark", "pick", "toggle", "face"].includes(field.type)) expect(at, `${where}.${field.key}`).toBeDefined();
      }
    };
    for (const kind of kinds) {
      const block = starterBlock(kind, "x") as unknown as Record<string, unknown>;
      const described = new Set(kindEntry(kind).fields.flatMap(keysOf));
      for (const name of Object.keys(block)) if (name !== "kind") expect(described.has(name), `${kind}.${name} has no field in the library`).toBe(true);
      walk(kindEntry(kind).fields, block, kind);
    }
    // Every block in the Toolkit course is fully described too: no part of it is out of an author's reach.
    for (const lesson of toolkit.lessons) for (const block of lesson.blocks as Record<string, unknown>[]) {
      const described = new Set(kindEntry(block.kind as Kind).fields.flatMap(keysOf));
      for (const name of Object.keys(block)) if (name !== "kind") expect(described.has(name), `${block.kind}.${name}`).toBe(true);
    }
  });

  it("adds, renames, reorders and deletes lessons", () => {
    let draft = newCourse("A new course");
    draft = must(draft, { type: "addLesson", title: "Listening first" });
    draft = must(draft, { type: "addLesson", title: "Listening first" });
    expect(draft.course.lessons.map(l => l.id)).toEqual(["lesson-1", "listening-first", "listening-first-2"]);
    draft = must(draft, { type: "set", target: { at: "lesson", lesson: "listening-first" }, path: ["title"], value: "Listen before you plan" });
    expect(draft.course.lessons[1]).toMatchObject({ id: "listening-first", title: "Listen before you plan" });
    draft = must(draft, { type: "moveLesson", lesson: "listening-first", by: -1 });
    expect(draft.course.lessons.map(l => l.id)).toEqual(["listening-first", "lesson-1", "listening-first-2"]);
    expect(refused(draft, { type: "moveLesson", lesson: "listening-first", by: -1 })).toBeTruthy();
    draft = must(draft, { type: "deleteLesson", lesson: "lesson-1" });
    draft = must(draft, { type: "deleteLesson", lesson: "listening-first-2" });
    expect(refused(draft, { type: "deleteLesson", lesson: "listening-first" })).toMatch(/at least one lesson/);
    expect(refused(draft, { type: "addLesson", title: "   " })).toMatch(/needs a title/);
    expect(refused(draft, { type: "set", target: { at: "lesson", lesson: "listening-first" }, path: ["id"], value: "other" })).toBeTruthy();
    expect(validate(draft)).toEqual({ ok: true });
  });

  it("adds, reorders, duplicates and deletes blocks, and a block's background travels with it", () => {
    let draft = newCourse("A new course");
    const lesson = "lesson-1";
    draft = must(draft, { type: "addBlock", lesson, index: 1, kind: "statement" });
    draft = must(draft, { type: "addBlock", lesson, index: 1, kind: "flashcards" });
    const [text, cards, statement] = draft.course.lessons[0].blocks;
    expect([text.block.kind, cards.block.kind, statement.block.kind]).toEqual(["text", "flashcards", "statement"]);
    draft = must(draft, { type: "background", lesson, block: cards.key, value: "navy" });
    draft = must(draft, { type: "moveBlock", lesson, block: cards.key, by: 1 });
    draft = must(draft, { type: "duplicateBlock", lesson, block: cards.key });
    const now = draft.course.lessons[0].blocks;
    expect(now.map(entry => entry.block.kind)).toEqual(["text", "statement", "flashcards", "flashcards"]);
    expect(now.map(entry => entry.background)).toEqual(["white", "white", "navy", "navy"]);
    expect(new Set(now.map(entry => entry.key)).size).toBe(4);
    expect(now[3].block).toEqual(now[2].block);
    expect(now[3].block).not.toBe(now[2].block);
    expect(toFile(draft).look.backgrounds).toEqual({ "lesson-1": ["white", "white", "navy", "navy"] });
    for (const entry of now.slice(1)) draft = must(draft, { type: "deleteBlock", lesson, block: entry.key });
    expect(refused(draft, { type: "deleteBlock", lesson, block: text.key })).toMatch(/at least one block/);
    expect(BACKGROUNDS).toEqual(["white", "blue", "navy"]);
  });

  it("duplicates a photograph block without using the photograph twice, and gives a recording still to be made its own address", () => {
    let draft = everyKind();
    const lesson = draft.course.lessons[0];
    const of = (kind: Kind) => lesson.blocks.find(entry => entry.block.kind === kind)!;
    const chosen = { base: "/equity-toolkit-player/photos/lesson-01", alt: "A team reviews a proposal together.", width: 3840, height: 2560 };
    draft = must(draft, { type: "set", target: { at: "block", lesson: lesson.id, block: of("image").key }, path: ["photo"], value: chosen });
    draft = must(draft, { type: "duplicateBlock", lesson: lesson.id, block: of("image").key });
    draft = must(draft, { type: "duplicateBlock", lesson: lesson.id, block: of("recording").key });
    const blocks = draft.course.lessons[0].blocks.map(entry => entry.block);
    const [photo, copy] = blocks.filter(block => block.kind === "image");
    expect(photo.photo).toEqual(chosen);
    expect(isToAdd(pictureAddress(copy.photo))).toBe(true);
    const sounds = blocks.filter(block => block.kind === "recording").map(block => block.recording.src);
    expect(sounds).toHaveLength(2);
    expect(new Set(sounds).size).toBe(2);
  });

  it("refuses any change that would leave the course outside the format, and changes nothing", () => {
    const draft = everyKind();
    const lesson = draft.course.lessons[0];
    const of = (kind: Kind): Target => ({ at: "block", lesson: lesson.id, block: lesson.blocks.find(entry => entry.block.kind === kind)!.key });
    expect(refused(draft, { type: "set", target: of("text"), path: ["paragraphs", 0], value: "   " })).toMatch(/needs some words/);
    // A text block may be a heading on its own, so its last paragraph goes only when it has a heading.
    expect(refused(draft, { type: "remove", target: of("text"), path: ["paragraphs"], index: 0 })).toMatch(/needs a heading or a paragraph/);
    expect(refused(draft, { type: "remove", target: of("tabs"), path: ["items"], index: 0 })).toMatch(/at least 2/);
    expect(refused(draft, { type: "set", target: of("text"), path: ["kind"], value: "statement" })).toBeTruthy();
    expect(refused(draft, { type: "set", target: of("downloads"), path: ["items", 0, "href"], value: "planning sheet.pdf" })).toMatch(/address/);
    expect(refused(draft, { type: "set", target: of("downloads"), path: ["items", 0, "pages"], value: 0 })).toMatch(/whole number/);
    expect(refused(draft, { type: "mark", target: of("scenario"), path: ["options"], index: 0, flag: "best", on: false, only: false })).toMatch(/works best/);
    expect(refused(draft, { type: "set", target: { at: "lesson", lesson: lesson.id }, path: ["section"], value: "Nowhere" })).toBeTruthy();
    expect(refused(draft, { type: "set", target: { at: "course" }, path: ["lessons"], value: [] })).toBeTruthy();
    expect(refused(draft, { type: "cover", photo: { base: "lesson-01", alt: "", width: 1, height: 1 } })).toMatch(/photograph/);
    // A part the format lets a course leave out can be emptied; it is then left out of the file.
    const headed = must(draft, { type: "set", target: of("text"), path: ["heading"], value: "Why this matters" });
    const bare = must(headed, { type: "set", target: of("text"), path: ["heading"], value: undefined });
    expect("heading" in bare.course.lessons[0].blocks[0].block).toBe(false);
  });

  it("keeps a question at one answer that fits, cards in categories that exist, and lessons in sections that exist", () => {
    let draft = everyKind();
    const lesson = draft.course.lessons[0];
    const of = (kind: Kind): Target => ({ at: "block", lesson: lesson.id, block: lesson.blocks.find(entry => entry.block.kind === kind)!.key });
    const block = <K extends Kind>(kind: K) => draft.course.lessons[0].blocks.find(entry => entry.block.kind === kind)!.block as Extract<Block, { kind: K }>;
    draft = must(draft, { type: "insert", target: of("check"), path: ["options"], value: { text: "A third answer" } });
    draft = must(draft, { type: "mark", target: of("check"), path: ["options"], index: 2, flag: "correct", on: true, only: true });
    expect(block("check").options.map(option => Boolean(option.correct))).toEqual([false, false, true]);
    draft = must(draft, { type: "move", target: of("check"), path: ["options"], index: 2, by: -1 });
    expect(block("check").options.map(option => Boolean(option.correct))).toEqual([false, true, false]);

    draft = must(draft, { type: "insert", target: of("sorting"), path: ["categories"], value: "A third category" });
    draft = must(draft, { type: "insert", target: of("sorting"), path: ["items"], value: { text: "A third card", category: 2 } });
    draft = must(draft, { type: "removeCategory", target: of("sorting"), index: 1 });
    expect(block("sorting").categories).toHaveLength(2);
    expect(block("sorting").items.map(item => item.category)).toEqual([0, 0, 1]);

    expect(refused(draft, { type: "addSection", name: "Going further", at: 1 })).toMatch(/starts with a lesson/);
    draft = must(draft, { type: "addSection", name: "Going further", at: 1, lesson: "A second lesson" });
    expect(draft.course.lessons[1]).toMatchObject({ id: "a-second-lesson", section: "Going further" });
    draft = must(draft, { type: "renameSection", index: 1, name: "Next steps" });
    expect(draft.course.lessons[1].section).toBe("Next steps");
    expect(refused(draft, { type: "addSection", name: "Next steps", at: 1 })).toMatch(/already/);
    draft = must(draft, { type: "removeSection", index: 1 });
    expect(draft.course.lessons[1].section).toBe("Lessons");
    expect(refused(draft, { type: "removeSection", index: 0 })).toMatch(/at least one section/);
    expect(validate(draft)).toEqual({ ok: true });
  });

  it("estimates the length of a recording that is not made yet from its words, and leaves a real one alone", () => {
    let draft = newCourse("A new course");
    const target: Target = { at: "lesson", lesson: "lesson-1" };
    draft = must(draft, { type: "set", target, path: ["introduction"], value: plannedRecording("Introduction", "lesson-1-introduction") });
    const words = Array.from({ length: 150 }, () => "word").join(" ");
    draft = must(draft, { type: "set", target, path: ["introduction", "transcript", 0], value: words });
    expect(draft.course.lessons[0].introduction!.seconds).toBe(60);
    draft = must(draft, { type: "set", target, path: ["introduction"], value: { ...draft.course.lessons[0].introduction!, src: "/equity-toolkit-player/audio/lesson-01-introduction.mp3", seconds: 71 } });
    draft = must(draft, { type: "set", target, path: ["introduction", "transcript", 0], value: "Fewer words." });
    expect(draft.course.lessons[0].introduction!.seconds).toBe(71);
  });

  it("adds a spoken introduction to a lesson and takes it away, each where the format lists it", () => {
    let draft = newCourse("A new course");
    const target: Target = { at: "lesson", lesson: "lesson-1" };
    expect(Object.keys(draft.course.lessons[0])).toEqual(["id", "title", "minutes", "section", "blocks"]);
    draft = must(draft, { type: "set", target, path: ["introduction"], value: plannedRecording("Introduction", "lesson-1-introduction") });
    draft = must(draft, { type: "set", target, path: ["narration"], value: plannedRecording("The lesson’s main points", "lesson-1-narration") });
    // Added where the format lists them, so a saved file reads in the expected order.
    expect(Object.keys(toFile(draft).course.lessons[0])).toEqual(["id", "title", "minutes", "section", "introduction", "narration", "blocks"]);
    expect(checks(draft).filter(item => item.lesson === "lesson-1" && !item.block).map(item => item.rule).sort()).toEqual(["file", "file", "transcript", "transcript"]);
    draft = must(draft, { type: "set", target, path: ["introduction"], value: undefined });
    expect("introduction" in toFile(draft).course.lessons[0]).toBe(false);
    expect(courseSchema.safeParse(toFile(draft).course).success).toBe(true);
    // Only the recordings that exist are checked.
    expect(checks(draft).filter(item => item.lesson === "lesson-1" && !item.block).every(item => /main points/.test(item.message))).toBe(true);
  });

  it("stays inside the format through a long run of changes, whatever they are", () => {
    let seed = 20261222;
    const random = (below: number) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % below; };
    const pick = <T,>(list: readonly T[]): T => list[random(list.length)];
    let draft = everyKind();
    let made = 0;
    for (let turn = 0; turn < 1500; turn++) {
      const lesson = pick(draft.course.lessons);
      const entry = pick(lesson.blocks);
      const block: Target = { at: "block", lesson: lesson.id, block: entry.key };
      const names = Object.keys(entry.block).filter(name => name !== "kind");
      const name = names.length ? pick(names) : "text";
      const value = (entry.block as unknown as Record<string, unknown>)[name];
      const by = pick([-1, 1] as const);
      const actions: Action[] = [
        { type: "addBlock", lesson: lesson.id, index: random(lesson.blocks.length + 1), kind: pick(kinds) },
        { type: "moveBlock", lesson: lesson.id, block: entry.key, by },
        { type: "duplicateBlock", lesson: lesson.id, block: entry.key },
        { type: "deleteBlock", lesson: lesson.id, block: entry.key },
        { type: "background", lesson: lesson.id, block: entry.key, value: pick(BACKGROUNDS) },
        { type: "set", target: block, path: [name], value: pick(["", "  ", "Words", undefined, 0, -3, 4, [], {}, null]) },
        { type: "set", target: block, path: [name, 0], value: pick(["", "Words", undefined, {}]) },
        { type: "remove", target: block, path: [name], index: random(3) },
        { type: "insert", target: block, path: [name], value: pick(["Words", "", {}, Array.isArray(value) && value.length ? value[0] : "Words"]) },
        { type: "move", target: block, path: [name], index: random(3), by },
        { type: "mark", target: block, path: ["options"], index: random(3), flag: pick(["correct", "best"] as const), on: random(2) === 0, only: random(2) === 0 },
        { type: "removeCategory", target: block, index: random(3) },
        { type: "addLesson", title: pick(["", "Another lesson", "Lesson 1"]) },
        { type: "moveLesson", lesson: lesson.id, by },
        { type: "deleteLesson", lesson: lesson.id },
        { type: "addSection", name: pick(["", "Lessons", "More"]), at: random(draft.course.lessons.length + 1), lesson: pick([undefined, "", "Another lesson"]) },
        { type: "moveSection", index: random(3), by },
        { type: "duplicateLesson", lesson: lesson.id },
        { type: "placeLesson", lesson: lesson.id, section: pick(draft.course.sections), index: pick([undefined, random(draft.course.lessons.length + 1)]) },
        { type: "addLesson", title: "Another lesson", index: random(draft.course.lessons.length + 1), section: pick([undefined, ...draft.course.sections]) },
        { type: "changeKind", lesson: lesson.id, block: entry.key, kind: pick(kinds) },
        { type: "moveBlocks", lesson: lesson.id, blocks: [entry.key], to: pick(draft.course.lessons).id, index: random(4) },
        { type: "duplicateBlocks", lesson: lesson.id, blocks: lesson.blocks.filter(() => random(2) === 0).map(item => item.key) },
        { type: "deleteBlocks", lesson: lesson.id, blocks: lesson.blocks.filter(() => random(2) === 0).map(item => item.key) },
        { type: "backgroundBlocks", lesson: lesson.id, blocks: [entry.key], value: pick(BACKGROUNDS) },
        { type: "renameSection", index: random(3), name: pick(["", "Renamed", "Lessons"]) },
        { type: "removeSection", index: random(3) },
        { type: "set", target: { at: "lesson", lesson: lesson.id }, path: [pick(["title", "minutes", "section", "introduction", "narration", "id", "blocks"])], value: pick(["", "Words", 0, 7, undefined]) },
        { type: "set", target: { at: "course" }, path: [pick(["title", "summary", "description", "outcomes", "sources", "sections", "lessons"])], value: pick(["", "Words", [], ["Words"], undefined]) },
      ];
      let result: ReturnType<typeof apply>;
      const chosen = pick(actions);
      try { result = apply(draft, chosen); } catch (error) { throw new Error(`Turn ${turn} threw: ${String(error)} on ${JSON.stringify(chosen)}\n${(error as Error).stack}`); }
      if (!result.refused) made++;
      else expect(result.draft).toBe(draft);
      draft = result.draft;
      if (!fits(draft)) throw new Error(`Turn ${turn} left the course outside the format.`);
    }
    // Enough of the changes were real ones for the run to mean something.
    expect(made).toBeGreaterThan(300);
    expect(courseSchema.safeParse(JSON.parse(JSON.stringify(toFile(draft).course))).success).toBe(true);
  });
});

describe("The checks an author sees", () => {
  const media = readMedia();

  it("lists starter words, missing descriptions, missing transcripts and files still to add, each with its place", () => {
    const draft = everyKind();
    const list = checks(draft, media);
    const lesson = draft.course.lessons[0];
    const key = (kind: Kind) => lesson.blocks.find(entry => entry.block.kind === kind)!.key;
    const has = (rule: string, block?: string) => list.some(item => item.rule === rule && item.block === block && item.lesson === (block || rule !== "empty" ? lesson.id : undefined));
    expect(has("description", key("image"))).toBe(true);
    expect(has("file", key("image"))).toBe(true);
    expect(has("transcript", key("recording"))).toBe(true);
    expect(has("file", key("recording"))).toBe(true);
    expect(has("file", key("downloads"))).toBe(true);
    // A new lesson has no spoken introduction, so nothing is said about one.
    expect(has("transcript", undefined)).toBe(false);
    expect(list.some(item => item.rule === "empty" && !item.lesson)).toBe(true);
    // A block with no words of its own (a divider) or only a photograph has none to report.
    for (const kind of kinds) if (!["continue", "image", "wholePicture", "divider", "useAtWork"].includes(kind)) expect(has("empty", key(kind)), kind).toBe(true);
    for (const kind of ["wholePicture", "pictureBeside"] as const) expect(has("description", key(kind)) && has("file", key(kind)), kind).toBe(true);
    expect(list.every(item => item.where && item.message && RULE_NAME[item.rule])).toBe(true);
    expect(new Set(list.map(item => item.id)).size).toBe(list.length);
    // The photograph block's starter description is reported once, as a description, not again as starter words.
    expect(list.filter(item => item.block === key("image")).map(item => item.rule).sort()).toEqual(["description", "file"]);
  });

  it("goes quiet as the gaps are filled", () => {
    let draft = newCourse("A new course");
    const lesson: Target = { at: "lesson", lesson: "lesson-1" };
    const block: Target = { at: "block", lesson: "lesson-1", block: draft.course.lessons[0].blocks[0].key };
    draft = must(draft, { type: "set", target: { at: "course" }, path: ["summary"], value: "Welcome a new colleague well." });
    draft = must(draft, { type: "set", target: { at: "course" }, path: ["description", 0], value: "For anyone who greets a new member of the team." });
    draft = must(draft, { type: "set", target: { at: "course" }, path: ["outcomes", 0], value: "Plan a first week." });
    draft = must(draft, { type: "set", target: block, path: ["paragraphs", 0], value: "A first week sets the tone." });
    // A lesson without a spoken introduction has nothing more to look at.
    expect(checks(draft, media)).toEqual([]);
    draft = must(draft, { type: "set", target: lesson, path: ["introduction"], value: plannedRecording("Introduction", "lesson-1-introduction") });
    expect(checks(draft, media).map(item => item.rule).sort()).toEqual(["file", "transcript"]);
    // A transcript of a few words for a recording of more than half a minute looks short.
    draft = must(draft, { type: "set", target: lesson, path: ["introduction"], value: { title: "Introduction", src: media.recordings[0].src, seconds: media.recordings[0].seconds, transcript: ["The words that are spoken."] } });
    expect(checks(draft, media).map(item => item.message)).toEqual([`The transcript looks short for a ${media.recordings[0].seconds < 60 ? `${media.recordings[0].seconds}-second` : `${Math.round(media.recordings[0].seconds / 60)}-minute`} recording. Check that it has every word spoken.`]);
    draft = must(draft, { type: "set", target: lesson, path: ["introduction", "transcript", 0], value: Array.from({ length: Math.ceil(media.recordings[0].seconds / 2) }, () => "word").join(" ") });
    expect(checks(draft, media)).toEqual([]);
    draft = must(draft, { type: "set", target: lesson, path: ["introduction", "src"], value: "/equity-toolkit-player/audio/not-there.mp3" });
    expect(checks(draft, media).map(item => item.rule)).toEqual(["file"]);
  });

  it("keeps the cover layout the author chose, after the cover, and leaves it out for the usual layout", () => {
    let draft = newCourse("A new course");
    draft = must(draft, { type: "cover", photo: { base: "/course-media/photos/welcome", alt: "Two colleagues talk over coffee.", width: 3840, height: 2560 } });
    draft = must(draft, { type: "set", target: { at: "course" }, path: ["coverLayout"], value: "above" });
    expect(Object.keys(toFile(draft).course)).toEqual(["title", "cover", "coverLayout", "summary", "description", "outcomes", "sources", "sections", "lessons"]);
    expect(apply(draft, { type: "set", target: { at: "course" }, path: ["coverLayout"], value: "left" }).refused).toBeTruthy();
    // With no photograph shown, the photograph is not checked: here its file is not in the media list.
    const cover = (list: ReturnType<typeof checks>) => list.filter(item => !item.lesson && /cover/i.test(item.message));
    expect(cover(checks(draft, { photos: [], recordings: [], portraits: [], downloads: [] })).length).toBeGreaterThan(0);
    draft = must(draft, { type: "set", target: { at: "course" }, path: ["coverLayout"], value: "none" });
    expect(cover(checks(draft, { photos: [], recordings: [], portraits: [], downloads: [] }))).toEqual([]);
    draft = must(draft, { type: "set", target: { at: "course" }, path: ["coverLayout"], value: undefined });
    expect("coverLayout" in toFile(draft).course).toBe(false);
  });

  it("notes a course title long enough for a catalog or a SCORM package to cut", () => {
    expect(titleNotes("A".repeat(100))).toEqual([]);
    expect(titleNotes("A".repeat(101))).toEqual(["Some learning system catalogs cut titles longer than 100 characters."]);
    expect(titleNotes("A".repeat(201))[1]).toMatch(/SCORM package keeps the first 200 characters/);
    // The same limit the package's manifest cuts at.
    expect(manifest({ id: "x", title: "A".repeat(201), files: [] })).toContain(`<title>${"A".repeat(TITLE_LIMIT)}</title>`);
    const long = must(newCourse("A new course"), { type: "set", target: { at: "course" }, path: ["title"], value: "Words ".repeat(20).trim() });
    expect(checks(long).filter(item => item.rule === "title").map(item => item.message)).toEqual(["The course title has 119 characters. Some learning system catalogs cut titles longer than 100 characters."]);
    expect(checks(newCourse("A new course")).filter(item => item.rule === "title")).toEqual([]);
  });

  it("follows the heading levels the player draws, and reports a smaller heading that comes first", () => {
    expect(headingLevels({ kind: "tabs", items: [{ title: "Inside", body: "Words" }, { body: "Words" }] })).toEqual([3]);
    expect(headingLevels({ kind: "tabs", heading: "Above", items: [{ title: "Inside", body: "Words" }, { body: "Words" }] })).toEqual([2, 3]);
    expect(headingLevels({ kind: "text", paragraphs: ["Words"] })).toEqual([]);
    // The player's own drawing, so this follows it: a block heading is h2, a heading inside tabs, steps or an example is h3.
    const player = readFileSync("browser/equity-toolkit-player/app.ts", "utf8");
    expect(player).toContain("'heading' in b&&b.heading?`<h2>${esc(b.heading)}</h2>`");
    expect(player).toContain("x.title?'<h3>'+esc(x.title)+'</h3>'");
    let draft = newCourse("A new course");
    draft = must(draft, { type: "addBlock", lesson: "lesson-1", index: 0, kind: "scenario" });
    const first = draft.course.lessons[0].blocks[0];
    expect(checks(draft).filter(item => item.rule === "headings").map(item => item.block)).toEqual([first.key]);
    draft = must(draft, { type: "set", target: { at: "block", lesson: "lesson-1", block: first.key }, path: ["heading"], value: "Meet the team" });
    expect(checks(draft).filter(item => item.rule === "headings")).toEqual([]);
  });

  it("reports contrast measured in the player against the block it was measured on", () => {
    let draft = newCourse("A new course");
    const entry = draft.course.lessons[0].blocks[0];
    const finding = { block: 0, text: "Pale words", ratio: 2.31, needs: 4.5 };
    expect(checks(draft, media, { "lesson-1": [finding] }).filter(item => item.rule === "contrast")).toEqual([]);
    draft = must(draft, { type: "background", lesson: "lesson-1", block: entry.key, value: "blue" });
    const [found] = checks(draft, media, { "lesson-1": [finding] }).filter(item => item.rule === "contrast");
    expect(found).toMatchObject({ lesson: "lesson-1", block: entry.key });
    expect(found.message).toMatch(/light blue background, “Pale words” has a contrast of 2\.3 to 1 and needs 4\.5 to 1/);
  });

  it("finds the Toolkit course's recordings, photographs and documents in the application, and notices when its lesson table needs review", () => {
    const draft = open(toolkit);
    const list = checks(draft, media);
    expect(list.filter(item => item.rule !== "headings")).toEqual([]);
    const moved = must(draft, { type: "moveLesson", lesson: draft.course.lessons[0].id, by: 1 });
    expect(checks(moved, media).filter(item => item.rule === "table")).toHaveLength(1);
    expect(media.photos).toHaveLength(13);
    expect(media.photos.every(photo => photo.width === 3840 && photo.height === 2560)).toBe(true);
    expect(media.portraits).toEqual([1, 2, 4, 5, 6, 7, 8]);
    for (const lesson of toolkit.lessons) {
      const file = media.recordings.find(item => item.src === lesson.introduction!.src)!;
      expect(Math.abs(file.seconds - lesson.introduction!.seconds), lesson.introduction!.src).toBeLessThanOrEqual(1);
    }
  });
});

describe("The look and the preview", () => {
  it("uses the application's three backgrounds, with ink that reads on each", () => {
    expect([BACKGROUND.white.fill, BACKGROUND.blue.fill, BACKGROUND.navy.fill]).toEqual(["#ffffff", "#D3E5F3", "#003865"]);
    for (const tone of BACKGROUNDS) expect(contrast(BACKGROUND[tone].ink, BACKGROUND[tone].fill), tone).toBeGreaterThanOrEqual(7);
    // Green is an accent on navy only: it reads there and nowhere else.
    expect(contrast("#A2DC51", "#003865")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#A2DC51", "#ffffff")).toBeLessThan(3);
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    const css = backgroundCss();
    expect(css).toContain(".learning-block.bg-blue{background:#D3E5F3");
    expect(css).toContain(".learning-block.bg-navy{background:#003865");
    // The player's colours restored inside light surfaces on navy are the player's own.
    const player = readFileSync("public/equity-toolkit-player/style.css", "utf8");
    for (const colour of ["--navy:#003865", "--ink:#0a304f", "--text:#243f52", "--muted:#486277", "--blue:#005b90", "--green:#3b6812"]) { expect(player).toContain(colour); expect(css).toContain(colour); }
  });

  it("draws the preview with the application's own player, given the course being written", () => {
    const page = previewDocument(readFileSync("public/equity-toolkit-player/index.html", "utf8")), files = previewFiles();
    const before = files[PREVIEW_FILES.before], after = files[PREVIEW_FILES.after];
    expect(page).toContain('href="/equity-toolkit-player/style.css"');
    expect(before).toContain('s.src="/equity-toolkit-player/app.js"');
    expect(page).not.toContain("course-data.js");
    expect(before).toContain("window.parent.courseBuilderPreview()");
    // Previewing never writes to a person's own place in the published course.
    expect(before).toContain('const KEY="dhs-toolkit-player-v1"');
    expect(readFileSync("browser/equity-toolkit-player/app.ts", "utf8")).toContain('key="dhs-toolkit-player-v1"');
    expect(page).toContain('<main id="main" tabindex="-1"><div id="view"></div></main>');
    // Drawing the preview, or measuring contrast off screen, never takes focus from the author's typing.
    expect(before).toContain("HTMLElement.prototype.focus=function(o){if(used)focus.call(this,o)}");
    expect(() => previewDocument("<html></html>")).toThrow(/player's page has changed/);
    // A download link in the preview says where it works, since the application saves nothing by the engine's own downloader.
    expect(after).toContain('closest("a[download]")');
    expect(after).toContain("A download link saves its file in the published course. The preview does not save files.");
  });

  it("writes no script, style or handler into the preview page: its scripts and its style are files beside it", () => {
    const page = previewDocument(readFileSync("public/equity-toolkit-player/index.html", "utf8")), files = previewFiles();
    // Every script tag names a file and holds nothing; there is no style tag, no style or handler on a tag, no script address.
    const scripts = [...page.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
    expect(scripts.map(([, attributes, inside]) => [attributes.trim(), inside])).toEqual([[`src="/${PREVIEW_FILES.before}"`, ""], [`src="/${PREVIEW_FILES.after}"`, ""]]);
    expect(page).not.toMatch(/<style\b/i);
    expect(page).not.toMatch(/\sstyle\s*=/i);
    expect(page).not.toMatch(/\son[a-z]+\s*=/i);
    expect(page).not.toMatch(/javascript:/i);
    expect(page).toContain(`<link rel="stylesheet" href="/${PREVIEW_FILES.style}">`);
    expect(Object.keys(files).sort()).toEqual(["preview-after.js", "preview-before.js", "preview.css"]);
    for (const name of [PREVIEW_FILES.before, PREVIEW_FILES.after]) expect(() => new Function(files[name])).not.toThrow();
    expect(files[PREVIEW_FILES.style]).toContain(".preview-note{");
  });
});

describe("The builder's words and place in the application", () => {
  const filesIn = (folder: string): string[] => readdirSync(folder).flatMap(name => statSync(join(folder, name)).isDirectory() ? filesIn(join(folder, name)) : [join(folder, name)]);
  const sources = ["components/course-builder", "lib/courses/builder", "desktop/main", "desktop/preload", "desktop/renderer", "desktop/shared", "desktop/windows"].flatMap(filesIn)
    .concat("docs/COURSE-BUILDER.md", "docs/COURSE-BUILDER-REFERENCE.md", "docs/COURSE-BUILDER-DESKTOP.md", "desktop/scripts/package.mjs");
  const read = (file: string) => readFileSync(file, "utf8");

  it("is called Course Builder, and names no other product", () => {
    expect(read("components/course-builder/builder.tsx")).toContain("<h1 id=\"cb-title\" tabIndex={-1}>Course Builder</h1>");
    for (const file of sources) {
      expect(read(file), file).not.toMatch(/articulate|storyline|\brise\b/i);
      expect(read(file), file).not.toMatch(/pilot|equity directors?|fictional/i);
    }
  });

  it("says example, never scenario, in anything an author reads", () => {
    const labels = (fields: Field[]): string[] => fields.flatMap(field => ["label" in field ? field.label : "", "item" in field ? field.item : "", "help" in field ? field.help ?? "" : "", ...(field.type === "list" ? labels(field.fields) : [])]);
    const said = [...KINDS.flatMap(entry => [entry.name, entry.about, entry.group, ...labels(entry.fields)]), ...Object.values(STARTER), ...Object.values(RULE_NAME)];
    for (const text of said) expect(text).not.toMatch(/scenario|fictional/i);
    expect(kindEntry("scenario").name).toBe("Worked example with a question");
    expect(Object.values(STARTER).every(isStarter)).toBe(true);
    // In the components, the word appears only as the format's own name for the block.
    for (const file of sources.filter(name => name.endsWith(".tsx") || name.endsWith(".md"))) expect(read(file).replace(/"scenario"|kind === "scenario"/g, ""), file).not.toMatch(/scenario/i);
  });

  it("is not linked from the application's menus or pages", () => {
    const elsewhere = ["app", "components", "lib", "public/essentials", "browser"].flatMap(filesIn)
      .filter(file => !sources.includes(file) && /\.(tsx?|mjs|js|json|html|md)$/.test(file) && statSync(file).size < 2_000_000);
    for (const file of elsewhere) expect(read(file).includes("course-builder"), file).toBe(false);
  });
});
