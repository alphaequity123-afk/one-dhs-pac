import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { course as courseSchema, pictureAddress, type Block } from "@/lib/courses/schema";
import {
  apply, changeKind, changesFor, isStarter, isToAdd, newCourse, openFile, outlineProblems, plannedRecording, STARTER, starterBlock, toCourse, toFile,
  type Action, type Draft, type Kind, type Note,
} from "@/lib/courses/builder/draft";
import { checks } from "@/lib/courses/builder/checks";
import { findMatches, replaceMatches } from "@/lib/courses/builder/find";
import { describe as name, record, startHistory, undo, redo, type History } from "@/lib/courses/builder/history";
import { EVERY_KIND } from "@/lib/courses/builder/kinds";
import { allNotes, bringIn, openNotes } from "@/lib/courses/builder/notes";
import { linesOf, makeBlocks, pasteIntoList, readHtml, readPasted, readPlain } from "@/lib/courses/builder/paste";
import { COURSE_PATTERNS, LESSON_PATTERNS, patternBlocks, patternCourse, SOURCES_HEADING } from "@/lib/courses/builder/patterns";
import { fileText } from "@/lib/courses/builder/store";
import { packages } from "@/lib/courses/engine/packages";
import { coursePackages, kitFiles } from "@/scripts/courses/export";

const toolkit = JSON.parse(readFileSync("data/courses/equity-analysis-toolkit.json", "utf8"));
const open = (value: unknown): Draft => { const opened = openFile(value); if (!opened.ok) throw new Error(opened.problem); return opened.draft; };
const must = (draft: Draft, action: Action): Draft => { const result = apply(draft, action); if (result.refused) throw new Error(result.refused); return result.draft; };
const refused = (draft: Draft, action: Action) => { const result = apply(draft, action); expect(result.draft).toBe(draft); return result.refused ?? ""; };
const fits = (draft: Draft) => courseSchema.safeParse(Object.fromEntries(Object.entries(toCourse(draft)).filter(([key]) => !["full", "scan", "mapping"].includes(key)))).success;
/** A change made the way the builder makes it: one step in the history. */
const step = (history: History, action: Action): History => { const result = apply(history.draft, action); if (result.refused) throw new Error(result.refused); return record(history, action, result.draft, 0); };
const note = (id: string, text: string, by?: string): Note => ({ id, text, time: 1_800_000_000_000, ...(by ? { by } : {}) });
const blocksOf = (draft: Draft, lesson = 0) => draft.course.lessons[lesson].blocks;

/** A course of two lessons in two sections: the first lesson with a photograph, a recording to make, a note and a coloured block. */
function twoLessons(): Draft {
  let draft = newCourse("Meeting a new colleague");
  draft = must(draft, { type: "addSection", name: "Going further", at: 1, lesson: "Second lesson" });
  for (const kind of ["image", "recording", "sorting"] as const) draft = must(draft, { type: "addBlock", lesson: "lesson-1", index: blocksOf(draft).length, kind });
  const [text, image, recording] = blocksOf(draft);
  draft = must(draft, { type: "set", target: { at: "block", lesson: "lesson-1", block: image.key }, path: ["photo"], value: { base: "/equity-toolkit-player/photos/lesson-01", alt: "Two colleagues talking at a table.", width: 3840, height: 2560 } });
  draft = must(draft, { type: "background", lesson: "lesson-1", block: recording.key, value: "blue" });
  draft = must(draft, { type: "addNotes", notes: [{ lesson: "lesson-1", note: note("n1", "Shorten this lesson.") }, { lesson: "lesson-1", block: text.key, note: note("n2", "Name the colleague here.") }] });
  return draft;
}

describe("The outline: lessons", () => {
  it("duplicates a lesson directly below it, with a new id, its own photographs and recordings to come, and its backgrounds and notes", () => {
    let history = startHistory(twoLessons());
    const before = history.draft;
    history = step(history, { type: "duplicateLesson", lesson: "lesson-1" });
    const [original, copy] = history.draft.course.lessons;
    expect(copy.title).toBe("Lesson 1 (copy)");
    expect(copy.id).not.toBe(original.id);
    expect(copy.section).toBe(original.section);
    expect(copy.blocks.map(entry => entry.block.kind)).toEqual(original.blocks.map(entry => entry.block.kind));
    expect(new Set([...original.blocks, ...copy.blocks].map(entry => entry.key)).size).toBe(original.blocks.length * 2);
    const photo = (blocks: typeof copy.blocks) => blocks.find(entry => entry.block.kind === "image")!.block as Extract<Block, { kind: "image" }>;
    expect(isToAdd(pictureAddress(photo(copy.blocks).photo))).toBe(true);
    expect(pictureAddress(photo(original.blocks).photo)).toBe("/equity-toolkit-player/photos/lesson-01");
    const sound = (blocks: typeof copy.blocks) => (blocks.find(entry => entry.block.kind === "recording")!.block as Extract<Block, { kind: "recording" }>).recording.src;
    expect(sound(copy.blocks)).not.toBe(sound(original.blocks));
    expect(isToAdd(sound(copy.blocks))).toBe(true);
    expect(copy.blocks.map(entry => entry.background)).toEqual(original.blocks.map(entry => entry.background));
    expect(toFile(history.draft).look.backgrounds[copy.id]).toEqual(["white", "white", "blue", "white"]);
    expect(copy.notes?.map(item => item.text)).toEqual(["Shorten this lesson."]);
    expect(copy.blocks[0].notes?.map(item => item.text)).toEqual(["Name the colleague here."]);
    expect(new Set(allNotes(history.draft).map(item => item.note.id)).size).toBe(4);
    expect(fits(history.draft)).toBe(true);
    // One step to undo, named for what it did.
    expect(history.past).toHaveLength(1);
    const back = undo(history)!;
    expect(back.said).toBe("Undone: lesson 1, Lesson 1, copied.");
    expect(back.history.draft).toBe(before);
    expect(redo(back.history)!.history.draft.course.lessons).toHaveLength(3);
  });

  it("adds a lesson at a place in the outline, in the section there, and moves a lesson to a place", () => {
    let draft = twoLessons();
    draft = must(draft, { type: "addLesson", title: "Between", index: 1 });
    expect(draft.course.lessons.map(lesson => [lesson.title, lesson.section])).toEqual([["Lesson 1", "Lessons"], ["Between", "Lessons"], ["Second lesson", "Going further"]]);
    draft = must(draft, { type: "addLesson", title: "First in the second section", index: 2, section: "Going further" });
    expect(draft.course.lessons[2]).toMatchObject({ title: "First in the second section", section: "Going further" });
    // Move to: position 1.
    draft = must(draft, { type: "placeLesson", lesson: "second-lesson", section: "Lessons", index: 0 });
    expect(draft.course.lessons.map(lesson => lesson.title)).toEqual(["Second lesson", "Lesson 1", "Between", "First in the second section"]);
    expect(draft.course.lessons[0].section).toBe("Lessons");
    expect(outlineProblems(draft.course)).toEqual([]);
    // A place that would split a section is refused.
    expect(refused(draft, { type: "placeLesson", lesson: "lesson-1", section: "Going further", index: 0 })).toMatch(/split/);
  });

  it("moves a lesson past a section's heading into that section, and refuses to leave a section empty", () => {
    let draft = twoLessons();
    draft = must(draft, { type: "addLesson", title: "Another", index: 1 });
    // The last lesson of "Lessons" moves down past the heading of "Going further", into it, keeping its place.
    draft = must(draft, { type: "moveLesson", lesson: "another", by: 1 });
    expect(draft.course.lessons.map(lesson => [lesson.id, lesson.section])).toEqual([["lesson-1", "Lessons"], ["another", "Going further"], ["second-lesson", "Going further"]]);
    // Moving the only lesson of "Lessons" would leave it empty.
    expect(refused(draft, { type: "moveLesson", lesson: "lesson-1", by: 1 })).toMatch(/without a lesson/);
    expect(refused(draft, { type: "deleteLesson", lesson: "lesson-1" })).toMatch(/without a lesson/);
    expect(refused(draft, { type: "moveLesson", lesson: "lesson-1", by: -1 })).not.toBe("");
    draft = must(draft, { type: "moveLesson", lesson: "another", by: -1 });
    expect(draft.course.lessons[1].section).toBe("Lessons");
  });

  it("moves a section with its lessons, splits a section in two, and keeps each section's lessons together", () => {
    let history = startHistory(twoLessons());
    history = step(history, { type: "addLesson", title: "Another", index: 1 });
    history = step(history, { type: "moveSection", index: 1, by: -1 });
    expect(history.draft.course.sections).toEqual(["Going further", "Lessons"]);
    expect(history.draft.course.lessons.map(lesson => lesson.id)).toEqual(["second-lesson", "lesson-1", "another"]);
    expect(undo(history)!.said).toBe("Undone: section “Going further” moved up.");
    // A section added between two lessons of one section takes the lessons after it.
    history = step(history, { type: "addSection", name: "Practice", at: 2 });
    expect(history.draft.course.sections).toEqual(["Going further", "Lessons", "Practice"]);
    expect(history.draft.course.lessons.map(lesson => lesson.section)).toEqual(["Going further", "Lessons", "Practice"]);
    // Removing a section puts its lessons in the section before it.
    history = step(history, { type: "removeSection", index: 2 });
    expect(history.draft.course.lessons.map(lesson => lesson.section)).toEqual(["Going further", "Lessons", "Lessons"]);
    // Removing the first puts them in the one after it.
    history = step(history, { type: "removeSection", index: 0 });
    expect(history.draft.course.lessons.every(lesson => lesson.section === "Lessons")).toBe(true);
    // A new section between lessons of two sections would empty one, so it is refused.
    const two = twoLessons();
    expect(refused(two, { type: "addSection", name: "Practice", at: 1 })).toMatch(/without a lesson/);
    expect(refused(two, { type: "addSection", name: "Practice", at: 0 })).toMatch(/without a lesson/);
  });

  it("names a course opened with its sections out of step, and changes nothing until the author does", () => {
    // The Toolkit keeps the rule already.
    expect(outlineProblems(open(toolkit).course)).toEqual([]);
    expect(checks(open(toolkit)).filter(item => item.rule === "outline")).toEqual([]);
    const broken = structuredClone(toolkit);
    broken.lessons[1].section = broken.sections[2];
    broken.sections.push("Empty for now");
    const draft = open(broken);
    expect(draft.course.lessons[1].section).toBe(broken.sections[2]);
    const found = checks(draft).filter(item => item.rule === "outline").map(item => item.message);
    expect(found).toHaveLength(3);
    expect(found[0]).toMatch(/are not together in the outline \(lessons 1 and 3\)/);
    expect(found[1]).toMatch(/are not together in the outline \(lessons 2, 7, 8/);
    expect(found[2]).toMatch(/“Empty for now” has no lessons/);
    // Opening and saving does not put it right silently.
    expect(JSON.stringify(toFile(draft).course)).toBe(JSON.stringify(broken));
    // Other changes are still made.
    expect(apply(draft, { type: "set", target: { at: "course" }, path: ["summary"], value: "A new summary." }).refused).toBeUndefined();
  });
});

describe("Starting patterns", () => {
  it("gives every lesson pattern blocks that fit the course format, with starter words the checks list", () => {
    let draft = open(toolkit);
    for (const pattern of LESSON_PATTERNS) {
      const blocks = patternBlocks(pattern.id, draft.course);
      draft = must(draft, { type: "addLesson", title: `${pattern.name} lesson`, index: 0, blocks });
      const lesson = draft.course.lessons[0];
      const flagged = checks(draft).filter(item => item.lesson === lesson.id && item.rule === "empty");
      expect(flagged.length, pattern.name).toBeGreaterThan(0);
    }
    expect(fits(draft)).toBe(true);
    const kindsOf = (id: string) => draft.course.lessons.find(lesson => lesson.title === `${id} lesson`)!.blocks.map(entry => entry.block.kind);
    expect(kindsOf("Blank")).toEqual(["text"]);
    expect(kindsOf("Opening")).toEqual(["text", "numbered", "statement"]);
    expect(kindsOf("Worked example")).toEqual(["scenario", "note"]);
    expect(kindsOf("Practice")).toEqual(["check", "check", "sorting"]);
    // The Toolkit links to the analysis tool, so Apply it at work does too, to the same tool.
    expect(kindsOf("Apply it at work")).toEqual(["text", "numbered", "downloads", "useAtWork"]);
    expect(kindsOf("Closing")).toEqual(["numbered", "statement", "text"]);
    const closing = draft.course.lessons.find(lesson => lesson.title === "Closing lesson")!.blocks.map(entry => entry.block);
    expect(closing[0]).toEqual({ kind: "numbered", items: toolkit.outcomes });
    expect(closing[2]).toMatchObject({ kind: "text", heading: SOURCES_HEADING });
    expect((closing[2] as Extract<Block, { kind: "text" }>).paragraphs).toHaveLength(toolkit.sources.length);
    // A course that does not link to the analysis tool gets no link in Apply it at work.
    expect(patternBlocks("work", newCourse().course).map(block => block.kind)).toEqual(["text", "numbered", "downloads"]);
    // Every download and recording a pattern adds has an address of its own.
    const addresses = draft.course.lessons.flatMap(lesson => lesson.blocks).flatMap(entry => entry.block.kind === "downloads" ? entry.block.items.map(item => item.href) : []);
    expect(addresses.every(address => address.startsWith("/"))).toBe(true);
  });

  it("starts a course from a pattern that fits the format, its lessons in order, with starter words listed", () => {
    for (const pattern of COURSE_PATTERNS) {
      const draft = patternCourse("A course from a pattern", pattern.id);
      expect(fits(draft)).toBe(true);
      expect(draft.course.lessons.map(lesson => lesson.title)).toEqual(pattern.lessons.map(lesson => lesson.title));
      expect(checks(draft).filter(item => item.rule === "empty").length).toBeGreaterThanOrEqual(pattern.lessons.length);
      expect(outlineProblems(draft.course)).toEqual([]);
    }
    expect(COURSE_PATTERNS.map(pattern => pattern.name)).toEqual(["Short course: three lessons", "Practice course: Opening, Worked example, Practice, Apply it at work, Closing"]);
  });

  it("say “example”, never the other word, and never call practice required or scored", () => {
    const words = JSON.stringify([LESSON_PATTERNS, COURSE_PATTERNS]);
    expect(words).not.toMatch(/scenario/i);
    expect(words).not.toMatch(/required|must|mandatory|graded|\bscore(?!d)/i);
    expect(LESSON_PATTERNS.find(pattern => pattern.id === "practice")!.about).toMatch(/nothing is scored/);
  });
});

describe("Pasting text", () => {
  const word = `<html xmlns:o="urn:schemas-microsoft-com:office:office"><head><style>p.MsoNormal{margin:0}</style></head><body lang=EN-US>
<h1>Why it matters</h1>
<p class=MsoNormal>Equity analysis asks who a decision helps, and who it might leave out.</p>
<p class=MsoListParagraphCxSpFirst style='text-indent:-.25in;mso-list:l0 level1 lfo1'><![if !supportLists]><span style='mso-list:Ignore'>1.<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp; </span></span><![endif]>Name the decision.</p>
<p class=MsoListParagraphCxSpLast style='text-indent:-.25in;mso-list:l0 level1 lfo1'><!--[if !supportLists]--><span style='mso-list:Ignore'>2.<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp; </span></span><!--[endif]-->Ask who it affects &amp; how.</p>
<p class=MsoNormal><img width=200 height=100 src="file:///C:/Users/a/image001.png" alt="A team at a whiteboard"></p>
<h2>Who to ask</h2>
<p class=MsoNormal>People closest to the work.</p>
</body></html>`;

  it("reads a word processor's HTML: headings, paragraphs and lists word for word, and pictures listed to add", () => {
    expect(readHtml(word)).toEqual([
      { type: "heading", text: "Why it matters" },
      { type: "paragraph", text: "Equity analysis asks who a decision helps, and who it might leave out." },
      { type: "list", items: ["Name the decision.", "Ask who it affects & how."] },
      { type: "picture", alt: "A team at a whiteboard" },
      { type: "heading", text: "Who to ask" },
      { type: "paragraph", text: "People closest to the work." },
    ]);
    const made = makeBlocks(readPasted({ html: word, text: "ignored" }), "text");
    expect(made.blocks).toEqual([
      { kind: "text", heading: "Why it matters", paragraphs: ["Equity analysis asks who a decision helps, and who it might leave out."] },
      { kind: "numbered", items: ["Name the decision.", "Ask who it affects & how."] },
      { kind: "image", photo: { base: "/course-media/to-add/photos/pasted", alt: "A team at a whiteboard", width: 3840, height: 2560 } },
      { kind: "text", heading: "Who to ask", paragraphs: ["People closest to the work."] },
    ]);
    expect(made.summary).toBe("2 Text blocks, each with a heading, 1 Numbered list and 1 photograph to add");
    expect(made.pictures).toEqual(["A team at a whiteboard"]);
    // Panels: one for each heading, the words under it inside.
    const panels = makeBlocks(readHtml(word), "accordion");
    expect(panels.summary).toBe("2 panels, each with a heading");
    expect(panels.blocks[0]).toEqual({ kind: "accordion", items: [
      { title: "Why it matters", body: "Equity analysis asks who a decision helps, and who it might leave out.\n\nName the decision.\n\nAsk who it affects & how." },
      { title: "Who to ask", body: "People closest to the work." },
    ] });
  });

  it("reads plain text: a short line before more words is a heading, marked lines a list; and makes each kind", () => {
    const text = "Step one\nGather the people closest to the work.\n\nStep two\nAsk who is helped.\n\nStep three\nAsk who is left out.\n\nStep four\nWrite down what changes.";
    const pieces = readPlain(text);
    expect(pieces.filter(piece => piece.type === "heading")).toHaveLength(4);
    expect(makeBlocks(pieces, "accordion").summary).toBe("4 panels, each with a heading");
    expect(makeBlocks(pieces, "tabs").summary).toBe("4 tabs, each with a heading");
    const steps = makeBlocks(pieces, "process").blocks[0] as Extract<Block, { kind: "process" }>;
    expect(steps.steps.map(item => item.title)).toEqual(["Step one", "Step two", "Step three", "Step four"]);
    expect(steps.steps[3].body).toBe("Write down what changes.");
    const cards = makeBlocks(pieces, "flashcards").blocks[0] as Extract<Block, { kind: "flashcards" }>;
    expect(cards.cards[0]).toEqual({ front: "Step one", back: "Gather the people closest to the work." });
    const sorting = makeBlocks(readPlain("Helps\n- More time to plan\n- Clear steps\n\nGets in the way\n- No one asked"), "sorting");
    expect(sorting.blocks[0]).toMatchObject({ kind: "sorting", categories: ["Helps", "Gets in the way"], items: [{ text: "More time to plan", category: 0 }, { text: "Clear steps", category: 0 }, { text: "No one asked", category: 1 }] });
    expect(sorting.summary).toBe("2 categories from the headings, and 3 cards to sort");
    const list = makeBlocks(readPlain("1. Name the decision.\n2. Ask who it affects.\n3. Write it down."), "numbered");
    expect(list.blocks).toEqual([{ kind: "numbered", items: ["Name the decision.", "Ask who it affects.", "Write it down."] }]);
    // Every kind fits the course format when added to a lesson, as one step.
    for (const kind of ["text", "numbered", "accordion", "tabs", "process", "flashcards", "sorting"] as const) {
      let history = startHistory(newCourse());
      history = step(history, { type: "insertBlocks", lesson: "lesson-1", index: 1, blocks: makeBlocks(readPasted({ html: word }), kind).blocks });
      expect(fits(history.draft), kind).toBe(true);
      expect(history.past).toHaveLength(1);
      expect(undo(history)!.history.draft.course.lessons[0].blocks).toHaveLength(1);
    }
    // A lesson started from pasted text.
    const lesson = must(newCourse(), { type: "addLesson", title: "From my notes", blocks: makeBlocks(readPlain(text), "text").blocks });
    expect(lesson.course.lessons[1].blocks.map(entry => entry.block.kind)).toEqual(["text", "text", "text", "text"]);
  });

  it("makes one item for each line pasted into one item of a list, as one step", () => {
    expect(linesOf("• First point\r\n\r\n• Second point\n3. Third point")).toEqual(["First point", "Second point", "Third point"]);
    let history = startHistory(newCourse());
    history = step(history, { type: "addBlock", lesson: "lesson-1", index: 1, kind: "numbered" });
    const key = history.draft.course.lessons[0].blocks[1].key;
    const target = { at: "block" as const, lesson: "lesson-1", block: key };
    const made = pasteIntoList({ target, path: ["items"], list: [STARTER.item, STARTER.item], index: 0, part: [], before: "", after: "", text: "One\nTwo\nThree\nFour" })!;
    expect(made.count).toBe(4);
    history = step(history, made.action);
    expect((history.draft.course.lessons[0].blocks[1].block as Extract<Block, { kind: "numbered" }>).items).toEqual(["One", "Two", "Three", "Four", STARTER.item]);
    expect(history.past).toHaveLength(2);
    expect(undo(history)!.said).toBe("Undone: 4 points made from the pasted lines.");
    // In a list of cards, each line is a card with the same category.
    history = step(history, { type: "addBlock", lesson: "lesson-1", index: 2, kind: "sorting" });
    const sorting = history.draft.course.lessons[0].blocks[2];
    const cards = (sorting.block as Extract<Block, { kind: "sorting" }>).items;
    history = step(history, pasteIntoList({ target: { at: "block", lesson: "lesson-1", block: sorting.key }, path: ["items"], list: cards, index: 1, part: ["text"], before: "", after: "", text: "A\nB" })!.action);
    expect((history.draft.course.lessons[0].blocks[2].block as Extract<Block, { kind: "sorting" }>).items).toEqual([{ text: STARTER.card, category: 0 }, { text: "A", category: 1 }, { text: "B", category: 1 }]);
    expect(pasteIntoList({ target, path: ["items"], list: ["x"], index: 0, part: [], before: "", after: "", text: "Just one line" })).toBeNull();
  });
});

describe("Find and replace", () => {
  function searchable(): Draft {
    let draft = twoLessons();
    draft = must(draft, { type: "set", target: { at: "course" }, path: ["summary"], value: "Helps a team welcome a colleague." });
    draft = must(draft, { type: "set", target: { at: "lesson", lesson: "second-lesson" }, path: ["title"], value: "The colleague's first week" });
    const [text, , recording] = blocksOf(draft);
    draft = must(draft, { type: "set", target: { at: "block", lesson: "lesson-1", block: text.key }, path: ["paragraphs", 0], value: "A Colleague joins. Colleagues help; colleague-to-colleague." });
    draft = must(draft, { type: "set", target: { at: "block", lesson: "lesson-1", block: recording.key }, path: ["recording", "transcript", 0], value: "Welcome, colleague." });
    draft = must(draft, { type: "set", target: { at: "block", lesson: "lesson-1", block: recording.key }, path: ["recording", "src"], value: "/course-media/to-add/audio/colleague.mp3" });
    return draft;
  }

  it("finds words in the details, titles, blocks, transcripts and photograph descriptions, and never in addresses or carried parts", () => {
    const draft = searchable();
    const found = findMatches(draft, "colleague");
    const parts = found.map(match => match.part);
    expect(parts).toContain("Summary");
    expect(parts).toContain("Title of the lesson");
    expect(parts).toContain("Paragraph 1");
    expect(parts).toContain("Recording, transcript paragraph 1");
    expect(found.some(match => match.path.includes("src"))).toBe(false);
    expect(findMatches(draft, "talking").map(match => match.part)).toEqual(["Description of the photograph"]);
    expect(findMatches(draft, "equity-toolkit-player")).toEqual([]);
    // Match case and Whole words.
    const paragraph = (options: Parameters<typeof findMatches>[2]) => findMatches(draft, "colleague", options).filter(match => match.part === "Paragraph 1").map(match => match.found);
    expect(paragraph({})).toEqual(["Colleague", "Colleague", "colleague", "colleague"]);
    expect(paragraph({ matchCase: true })).toEqual(["colleague", "colleague"]);
    expect(paragraph({ wholeWords: true })).toEqual(["Colleague", "colleague", "colleague"]);
    expect(paragraph({ wholeWords: true, matchCase: true })).toEqual(["colleague", "colleague"]);
    const first = findMatches(draft, "colleague").find(match => match.part === "Summary")!;
    expect(first.before + first.found + first.after).toBe("Helps a team welcome a colleague.");
    // The Toolkit's carried parts are not searched: a phrase only they hold is not found.
    const kit = open(toolkit);
    const carried = JSON.stringify(toolkit.full).match(/"([A-Z][a-z]+ [a-z]+ [a-z]+)"/)![1];
    const inCourse = JSON.stringify(toCourse({ ...kit, course: { ...kit.course, full: undefined, scan: undefined, mapping: undefined } as typeof kit.course })).includes(carried);
    if (!inCourse) expect(findMatches(kit, carried)).toEqual([]);
    expect(findMatches(kit, "/equity-toolkit-player/")).toEqual([]);
  });

  it("replaces one match, or all of them as one step", () => {
    let history = startHistory(searchable());
    const before = history.draft;
    const all = findMatches(history.draft, "colleague", { wholeWords: true });
    const replaceAll = replaceMatches(history.draft, all, "teammate", `Replaced ${all.length} matches`)!;
    history = step(history, replaceAll);
    expect(findMatches(history.draft, "colleague", { wholeWords: true })).toEqual([]);
    // “Colleagues” is another word, so it stays (in a paragraph and a photograph's description).
    expect(findMatches(history.draft, "Colleagues")).toHaveLength(2);
    expect(toCourse(history.draft).lessons[1].title).toBe("The teammate's first week");
    expect(history.past).toHaveLength(1);
    expect(undo(history)!.history.draft).toBe(before);
    // Replace one.
    const one = findMatches(before, "colleague").find(match => match.part === "Summary")!;
    const replaced = must(before, replaceMatches(before, [one], "new colleague", "Replaced one match")!);
    expect(replaced.course.summary).toBe("Helps a team welcome a new colleague.");
    // A replacement that would leave a part empty is refused and nothing changes.
    const title = findMatches(before, "Meeting a new colleague", { matchCase: true });
    expect(refused(before, replaceMatches(before, title, "", "Replaced")!)).toMatch(/Nothing was changed/);
    // Section names change with the lessons in them.
    const section = findMatches(before, "Going further");
    const renamed = must(before, replaceMatches(before, section, "Next steps", "Replaced")!);
    expect(renamed.course.sections).toEqual(["Lessons", "Next steps"]);
    expect(renamed.course.lessons[1].section).toBe("Next steps");
  });
});

describe("Change to", () => {
  it("offers only kinds whose parts carry over", () => {
    expect(changesFor("accordion")).toEqual(["tabs", "process"]);
    expect(changesFor("tabs")).toEqual(["accordion", "process"]);
    expect(changesFor("text")).toEqual(["numbered", "bulleted"]);
    expect(changesFor("numbered")).toEqual(["text", "bulleted"]);
    expect(changesFor("wholePicture")).toEqual(["pictureBeside"]);
    expect(changesFor("barChart")).toEqual(["lineChart"]);
    expect(changesFor("quote")).toEqual(["statement", "note"]);
    expect(changesFor("sorting")).toEqual([]);
    for (const kind of Object.keys(EVERY_KIND) as Kind[]) for (const other of changesFor(kind)) expect(changesFor(other)).toContain(kind);
  });

  it("changes Panels to Tabs to Steps keeping every title and body, and Text to a Numbered list keeping its words, as one step each", () => {
    let history = startHistory(newCourse());
    const panels: Block = { kind: "accordion", heading: "Three questions", items: [{ title: "Who is helped?", body: "Name them." }, { title: "Who is left out?", body: "Ask them." }, { title: "What changes?", body: "Write it down." }] };
    history = step(history, { type: "insertBlocks", lesson: "lesson-1", index: 1, blocks: [panels] });
    const key = history.draft.course.lessons[0].blocks[1].key;
    history = step(history, { type: "background", lesson: "lesson-1", block: key, value: "navy" });
    history = step(history, { type: "changeKind", lesson: "lesson-1", block: key, kind: "tabs" });
    expect(undo(history)!.said).toBe("Undone: block 2, changed from Panels to Tabs.");
    history = step(history, { type: "changeKind", lesson: "lesson-1", block: key, kind: "process" });
    const steps = history.draft.course.lessons[0].blocks[1];
    expect(steps.background).toBe("navy");
    expect(steps.block).toEqual({ kind: "process", heading: "Three questions", steps: [{ label: "Who is helped?", body: "Name them." }, { label: "Who is left out?", body: "Ask them." }, { label: "What changes?", body: "Write it down." }] });
    history = step(history, { type: "changeKind", lesson: "lesson-1", block: key, kind: "accordion" });
    expect(history.draft.course.lessons[0].blocks[1].block).toEqual(panels);
    // Text to a numbered list and back: paragraphs and points.
    const text = history.draft.course.lessons[0].blocks[0].key;
    history = step(history, { type: "set", target: { at: "block", lesson: "lesson-1", block: text }, path: ["paragraphs"], value: ["First.", "Second."] });
    history = step(history, { type: "changeKind", lesson: "lesson-1", block: text, kind: "numbered" });
    expect(history.draft.course.lessons[0].blocks[0].block).toEqual({ kind: "numbered", items: ["First.", "Second."] });
    history = step(history, { type: "changeKind", lesson: "lesson-1", block: text, kind: "text" });
    expect(history.draft.course.lessons[0].blocks[0].block).toEqual({ kind: "text", paragraphs: ["First.", "Second."] });
    expect(fits(history.draft)).toBe(true);
    // A kind whose parts do not carry over is refused.
    expect(refused(history.draft, { type: "changeKind", lesson: "lesson-1", block: text, kind: "sorting" })).not.toBe("");
  });

  it("says before the change what will not carry over", () => {
    expect(changeKind({ kind: "quote", text: "We start with who is affected.", who: "A program lead" }, "statement")!.lost).toEqual(["Who said it: “A program lead”"]);
    expect(changeKind({ kind: "statement", text: "Ask first." }, "note")).toEqual({ block: { kind: "note", lead: STARTER.lead, text: "Ask first." }, lost: [], added: ["A lead-in, with starter words to replace"] });
    // A list draws the words under its heading, so they carry over; a smaller heading becomes a main one.
    expect(changeKind({ kind: "text", heading: "Why", intro: "Some words first.", paragraphs: ["A."] }, "numbered")).toEqual({ block: { kind: "numbered", heading: "Why", intro: "Some words first.", items: ["A."] }, lost: [], added: [] });
    expect(changeKind({ kind: "text", heading: "Why", level: 3, paragraphs: [] }, "bulleted")).toEqual({
      block: { kind: "bulleted", heading: "Why", items: [STARTER.item] }, lost: ["The smaller heading size: the heading becomes a main heading"], added: ["A point, with starter words to replace"] });
    expect(changeKind({ kind: "tabs", items: [{ label: "One", title: "The first", body: "A." }, { label: "Two", body: "B." }] }, "accordion")!.lost).toEqual(["The heading inside tab 1: “The first”"]);
    const single = changeKind({ kind: "accordion", items: [{ title: "Only one", body: "A." }] }, "tabs")!;
    expect(single.added).toEqual(["A second tab, with starter words to replace"]);
    expect(isStarter((single.block as Extract<Block, { kind: "tabs" }>).items[1].label)).toBe(true);
  });
});

describe("Several blocks at once", () => {
  it("moves blocks to another lesson, gives them one background, copies and deletes them, each as one step, backgrounds and notes in step", () => {
    let history = startHistory(twoLessons());
    const [text, image, recording, sorting] = blocksOf(history.draft).map(entry => entry.key);
    history = step(history, { type: "backgroundBlocks", lesson: "lesson-1", blocks: [text, sorting], value: "blue" });
    expect(blocksOf(history.draft).map(entry => entry.background)).toEqual(["blue", "white", "blue", "blue"]);
    expect(undo(history)!.said).toBe("Undone: 2 blocks given a background.");
    history = step(history, { type: "duplicateBlocks", lesson: "lesson-1", blocks: [text, image] });
    expect(blocksOf(history.draft).map(entry => entry.block.kind)).toEqual(["text", "text", "image", "image", "recording", "sorting"]);
    const copyOfImage = blocksOf(history.draft)[3].block as Extract<Block, { kind: "image" }>;
    expect(isToAdd(pictureAddress(copyOfImage.photo))).toBe(true);
    expect(blocksOf(history.draft)[1].notes?.[0].text).toBe("Name the colleague here.");
    expect(blocksOf(history.draft)[1].notes?.[0].id).not.toBe("n2");
    history = step(history, { type: "moveBlocks", lesson: "lesson-1", blocks: [text, recording], to: "second-lesson", index: 1 });
    expect(blocksOf(history.draft, 1).map(entry => entry.key)).toEqual([blocksOf(history.draft, 1)[0].key, text, recording]);
    expect(blocksOf(history.draft, 1).map(entry => entry.background)).toEqual(["white", "blue", "blue"]);
    expect(blocksOf(history.draft, 1)[1].notes?.[0].text).toBe("Name the colleague here.");
    const file = toFile(history.draft);
    for (const lesson of file.course.lessons) {
      const tones = file.look.backgrounds[lesson.id];
      if (tones) expect(tones).toHaveLength(lesson.blocks.length);
      const notes = file.notes?.[lesson.id];
      if (notes) expect(notes.blocks).toHaveLength(lesson.blocks.length);
    }
    expect(undo(history)!.said).toBe("Undone: 2 blocks moved to lesson 2, Second lesson.");
    const before = history.draft;
    history = step(history, { type: "deleteBlocks", lesson: "lesson-1", blocks: blocksOf(history.draft).slice(0, 2).map(entry => entry.key) });
    expect(blocksOf(history.draft)).toHaveLength(blocksOf(before).length - 2);
    expect(undo(history)!.history.draft).toBe(before);
    expect(history.past).toHaveLength(4);
    // A lesson keeps at least one block.
    expect(refused(history.draft, { type: "deleteBlocks", lesson: "lesson-1", blocks: blocksOf(history.draft).map(entry => entry.key) })).toMatch(/at least one block/);
    expect(refused(history.draft, { type: "moveBlocks", lesson: "lesson-1", blocks: blocksOf(history.draft).map(entry => entry.key), to: "second-lesson", index: 0 })).toMatch(/at least one/);
  });

  it("moves one block to another lesson, and back", () => {
    let draft = twoLessons();
    const sorting = blocksOf(draft)[3].key;
    draft = must(draft, { type: "moveBlocks", lesson: "lesson-1", blocks: [sorting], to: "second-lesson", index: 1 });
    expect(blocksOf(draft, 1).map(entry => entry.block.kind)).toEqual(["text", "sorting"]);
    draft = must(draft, { type: "moveBlocks", lesson: "second-lesson", blocks: [sorting], to: "lesson-1", index: 0 });
    expect(blocksOf(draft)[0].block.kind).toBe("sorting");
  });
});

describe("Undo and Redo", () => {
  it("names each step, joins typing in one place, and says where it was", () => {
    let history = startHistory(twoLessons());
    const sorting = blocksOf(history.draft)[3].key;
    history = step(history, { type: "deleteBlock", lesson: "lesson-1", block: sorting });
    const back = undo(history)!;
    expect(back.said).toBe("Undone: block 4, Sorting, deleted.");
    expect(back.where).toEqual({ lesson: "lesson-1", block: sorting });
    expect(redo(back.history)!.said).toBe("Redone: block 4, Sorting, deleted.");
    const target = { at: "block" as const, lesson: "lesson-1", block: blocksOf(history.draft)[0].key };
    history = step(history, { type: "set", target, path: ["paragraphs", 0], value: "W" });
    history = step(history, { type: "set", target, path: ["paragraphs", 0], value: "Wo" });
    history = step(history, { type: "set", target, path: ["paragraphs", 0], value: "Words" });
    expect(history.past).toHaveLength(2);
    expect(undo(history)!.said).toBe("Undone: block 1, Text, changed.");
    expect(name({ type: "addBlock", lesson: "lesson-1", index: 1, kind: "note" }, history.draft, history.draft)).toBe("block 2, Note, added to lesson 1, Lesson 1");
  });
});

describe("Notes for authors", () => {
  const dir = mkdtempSync(join(tmpdir(), "course-notes-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("follow their blocks when blocks move, and are kept beside the course, never in it", () => {
    let draft = twoLessons();
    expect(openNotes(draft)).toBe(2);
    draft = must(draft, { type: "moveBlock", lesson: "lesson-1", block: blocksOf(draft)[0].key, by: 1 });
    expect(blocksOf(draft)[1].notes?.[0].id).toBe("n2");
    const file = toFile(draft);
    expect(file.notes).toEqual({ "lesson-1": { lesson: [note("n1", "Shorten this lesson.")], blocks: [[], [note("n2", "Name the colleague here.")], [], []] } });
    expect(JSON.stringify(file.course)).not.toMatch(/Shorten this lesson|Name the colleague/);
    expect(JSON.stringify(toCourse(draft))).not.toMatch(/notes|Shorten this lesson/);
    // Saved, opened again: the notes are where they were.
    const again = open(JSON.parse(fileText("meeting", file)));
    const placesOf = (from: Draft) => allNotes(from).map(item => [item.lesson, item.block && from.course.lessons.find(lesson => lesson.id === item.lesson)!.blocks.findIndex(entry => entry.key === item.block), item.note]);
    expect(placesOf(again)).toEqual(placesOf(draft));
    // Resolve and reopen.
    draft = must(draft, { type: "resolveNote", id: "n2", resolved: true });
    expect(openNotes(draft)).toBe(1);
    draft = must(draft, { type: "resolveNote", id: "n2", resolved: false });
    expect(openNotes(draft)).toBe(2);
    draft = must(draft, { type: "removeNote", id: "n1" });
    expect(allNotes(draft).map(item => item.note.id)).toEqual(["n2"]);
  });

  it("never reach a package: the packages and the exporter carry the course without them", () => {
    let draft = newCourse("Meeting a new colleague");
    draft = must(draft, { type: "addNotes", notes: [{ lesson: "lesson-1", note: note("n1", "Shorten this lesson.") }, { lesson: "lesson-1", block: blocksOf(draft)[0].key, note: note("n2", "Name the colleague here.") }] });
    const course = courseSchema.parse(toCourse(draft));
    const made = packages({ id: "meeting", course, look: toFile(draft).look, home: "", address: "https://example.org", kit: kitFiles(), file: () => undefined });
    for (const entry of [...made.web, ...made.scorm]) {
      const words = new TextDecoder().decode(entry.data);
      expect(words, entry.name).not.toMatch(/Shorten this lesson|Name the colleague here/);
    }
    const path = join(dir, "meeting.course.json");
    writeFileSync(path, fileText("meeting", toFile(draft)));
    expect(readFileSync(path, "utf8")).toMatch(/Shorten this lesson/);
    const exported = coursePackages(path);
    for (const entry of [...exported.web, ...exported.scorm]) expect(new TextDecoder().decode(entry.data), entry.name).not.toMatch(/Shorten this lesson|Name the colleague here/);
  }, 60_000);

  it("a copy for review takes notes and nothing else, and its notes come back to the course", () => {
    const course = twoLessons();
    const review: Draft = { ...open(JSON.parse(fileText("meeting-review", toFile(course)))), review: { of: "meeting" } };
    const sent = open(JSON.parse(fileText("meeting-review", toFile(review))));
    expect(sent.review).toEqual({ of: "meeting" });
    expect(refused(sent, { type: "set", target: { at: "course" }, path: ["summary"], value: "Changed." })).toMatch(/copy for review/);
    expect(refused(sent, { type: "deleteLesson", lesson: "second-lesson" })).toMatch(/copy for review/);
    let returned = must(sent, { type: "reviewName", name: "Pat" });
    const [first, second, third] = blocksOf(returned);
    returned = must(returned, { type: "addNotes", notes: [
      { lesson: "lesson-1", block: second.key, note: note("r1", "Is this photograph described well?", "Pat") },
      { lesson: "lesson-1", block: third.key, note: note("r2", "Add a transcript.", "Pat") },
      { lesson: "lesson-1", block: first.key, note: note("r3", "Lovely opening.", "Pat") },
      { lesson: "second-lesson", note: note("r4", "Add a closing.", "Pat") },
    ] });
    expect(returned.review).toEqual({ of: "meeting", name: "Pat" });

    // Meanwhile the author moved the photograph down and changed the words of the first block.
    let current = must(course, { type: "moveBlock", lesson: "lesson-1", block: blocksOf(course)[1].key, by: 1 });
    current = must(current, { type: "set", target: { at: "block", lesson: "lesson-1", block: blocksOf(current)[0].key }, path: ["paragraphs", 0], value: "New opening words." });
    const back = open(JSON.parse(fileText("meeting-review", toFile(returned))));
    const brought = bringIn(current, back);
    // The author's own notes are already there; the reviewer's four are new.
    expect(brought.already).toBe(2);
    expect(brought.placed.map(item => item.note.id)).toEqual(["r3", "r1", "r2", "r4"]);
    const placed = Object.fromEntries(brought.placed.map(item => [item.note.id, item]));
    // Matched by its words, though it moved.
    expect(placed.r1.block).toBe(blocksOf(current)[2].key);
    expect(placed.r2.block).toBe(blocksOf(current)[1].key);
    // Its block changed: the note is on the lesson, saying where it was.
    expect(placed.r3.block).toBeUndefined();
    expect(placed.r3.note.was).toBe("This note was on block 1, which has changed.");
    expect(placed.r4).toMatchObject({ lesson: "second-lesson" });
    expect(brought.moved).toBe(1);
    const withNotes = must(current, { type: "addNotes", notes: brought.placed });
    expect(openNotes(withNotes)).toBe(6);
    expect(withNotes.review).toBeUndefined();
  });

  it("the Toolkit course opens and saves as the same course, and a note on it stays beside it", () => {
    let draft = open(toolkit);
    expect(JSON.stringify(toFile(draft).course)).toBe(JSON.stringify(toolkit));
    draft = must(draft, { type: "addNotes", notes: [{ lesson: draft.course.lessons[0].id, block: blocksOf(draft)[0].key, note: note("k1", "Check this wording with the team.") }] });
    const file = toFile(draft);
    expect(JSON.stringify(file.course)).toBe(JSON.stringify(toolkit));
    expect(file.notes?.[draft.course.lessons[0].id].blocks).toHaveLength(toolkit.lessons[0].blocks.length);
    expect(JSON.stringify(toFile(open(JSON.parse(fileText("toolkit", file)))).course)).toBe(JSON.stringify(toolkit));
  });

  it("are read with care: notes for a block a lesson no longer has stay on the lesson, and broken notes are left out", () => {
    const file = JSON.parse(fileText("meeting", toFile(twoLessons())));
    file.notes["lesson-1"].blocks.push([note("x1", "On a block that is gone.")]);
    file.notes["gone-lesson"] = { lesson: [note("x2", "On a lesson that is gone.")], blocks: [] };
    file.notes["second-lesson"] = { lesson: [{ id: "bad id!", text: "" }], blocks: [] };
    const draft = open(file);
    const notes = allNotes(draft);
    expect(notes.find(item => item.note.id === "x1")).toMatchObject({ lesson: "lesson-1", note: { was: "This note was on block 5, which this lesson no longer has." } });
    expect(notes.find(item => item.note.id === "x2")).toMatchObject({ lesson: "lesson-1" });
    expect(notes.some(item => item.lesson === "second-lesson")).toBe(false);
  });
});

describe("Recordings still to make in copies", () => {
  it("a copied lesson's spoken introduction still to make gets an address of its own", () => {
    let draft = newCourse();
    draft = must(draft, { type: "set", target: { at: "lesson", lesson: "lesson-1" }, path: ["introduction"], value: plannedRecording("Introduction", "lesson-1-introduction") });
    draft = must(draft, { type: "duplicateLesson", lesson: "lesson-1" });
    const [a, b] = draft.course.lessons;
    expect(b.introduction!.src).not.toBe(a.introduction!.src);
    expect(fits(draft)).toBe(true);
    expect(starterBlock("text", "x")).toEqual({ kind: "text", paragraphs: [STARTER.paragraph] });
  });
});
