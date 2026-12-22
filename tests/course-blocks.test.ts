import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, describe, expect, it } from "vitest";
import { BuilderContext, type Builder } from "@/components/course-builder/context";
import { BlockCard, LessonEditor } from "@/components/course-builder/lesson-editor";
import { block as blockSchema, course as courseSchema, type Block } from "@/lib/courses/schema";
import { chartProblems, checks, headingLevels, tableProblems } from "@/lib/courses/builder/checks";
import { conversationProblems, goTo, removeStep } from "@/lib/courses/builder/conversation";
import { apply, changeKind, newCourse, openFile, STARTER, starterBlock, toCourse, type Action, type Draft, type Kind } from "@/lib/courses/builder/draft";
import { findKinds, FIND_AFTER, foundKinds, KINDS } from "@/lib/courses/builder/kinds";
import { readMedia } from "@/lib/courses/builder/media";
import { pasteIntoList } from "@/lib/courses/builder/paste";
import { addColumn, moveColumn, pasteCells, readAmount, removeRow } from "@/lib/courses/builder/tables";
import { courseFiles, exportCourse } from "@/scripts/courses/export";
import { openPlayer } from "./course-player-page";
import { SAMPLE_NOTES, SAMPLE_PORTRAIT, sampleCourse, sampleFile } from "./course-sample";

/**
 * Package 4: the blocks for this program's learning. Each new kind is in the format, drawn by the player, offered in
 * the builder with a description, checked, and carried in the packages.
 */
const NEW: Kind[] = ["bulleted", "table", "barChart", "lineChart", "wholePicture", "pictureBeside", "timeline", "divider", "conversation"];
const work = mkdtempSync(join(tmpdir(), "course-blocks-"));
afterAll(() => rmSync(work, { recursive: true, force: true }));

const must = (draft: Draft, action: Action): Draft => { const result = apply(draft, action); if (result.refused) throw new Error(result.refused); return result.draft; };
const refused = (draft: Draft, action: Action) => apply(draft, action).refused ?? "";
const opened = (value: unknown): Draft => { const result = openFile(value); if (!result.ok) throw new Error(result.problem); return result.draft; };
/** A course of one lesson whose blocks are these. */
const withBlocks = (...blocks: unknown[]) => {
  const course = sampleCourse();
  return { ...course, lessons: [{ ...course.lessons[0], blocks }] };
};
const page = (...blocks: unknown[]) => openPlayer({ course: withBlocks(...blocks), hash: "#lesson-1" });
const style = readFileSync("public/equity-toolkit-player/style.css", "utf8");

/** A stand-in for an element the player finds when a button is pressed, recording what the player does to it. */
type Fake = { dataset: Record<string, string>; innerHTML: string; textContent: string; attributes: Record<string, string>; focused: string[]; parts: Record<string, Fake> };
function fake(matches: string[] = [], dataset: Record<string, string> = {}, around: Record<string, Fake> = {}): Fake & Record<string, unknown> {
  const self: Fake & Record<string, unknown> = {
    dataset, innerHTML: "", textContent: "", attributes: {}, focused: [], parts: {},
    matches: (selector: string) => selector.split(",").some(part => matches.includes(part.trim())),
    closest: (selector: string) => selector === "button" ? self : around[selector] ?? null,
    getAttribute: (name: string) => self.attributes[name] ?? null,
    setAttribute: (name: string, value: unknown) => { self.attributes[name] = String(value); },
    removeAttribute: (name: string) => { delete self.attributes[name]; },
    focus: () => { self.focused.push("self"); },
    querySelector: (selector: string) => (self.parts[selector] ??= Object.assign(fake(), { focus: () => { self.focused.push(selector); } })),
  };
  return self;
}

describe("the format", () => {
  it("accepts every new kind's starter block", () => {
    for (const kind of NEW) expect(blockSchema.safeParse(starterBlock(kind, "x")).success, kind).toBe(true);
    expect(KINDS.length).toBeGreaterThan(FIND_AFTER);
  });

  it("lets a text block be a heading on its own, and a smaller heading", () => {
    expect(blockSchema.safeParse({ kind: "text", heading: "On its own", paragraphs: [] }).success).toBe(true);
    expect(blockSchema.safeParse({ kind: "text", heading: "Smaller", level: 3, paragraphs: ["Words."] }).success).toBe(true);
    expect(blockSchema.safeParse({ kind: "text", paragraphs: [] }).success).toBe(false);
    expect(blockSchema.safeParse({ kind: "text", heading: "Wrong size", level: 4, paragraphs: [] }).success).toBe(false);
  });

  it("keeps tables, charts and conversations whole", () => {
    const table = { kind: "table", caption: "Answers", columns: ["A", "B"], rows: [["1", "2"]] };
    expect(blockSchema.safeParse(table).success).toBe(true);
    expect(blockSchema.safeParse({ ...table, rows: [["1"]] }).success).toBe(false);
    expect(blockSchema.safeParse({ ...table, columns: Array(7).fill("A"), rows: [Array(7).fill("1")] }).success).toBe(false);
    expect(blockSchema.safeParse({ ...table, rows: Array(31).fill(["1", "2"]) }).success).toBe(false);
    expect(blockSchema.safeParse({ kind: "barChart", caption: "C", values: [{ label: "x".repeat(31), value: 1 }] }).success).toBe(false);
    const step = (id: string, next: Record<string, string>) => ({ id, role: "Lead", says: "Hello.", choices: [{ text: "A", response: "B", ...next }, { text: "C", response: "D", end: "Done." }] });
    expect(blockSchema.safeParse({ kind: "conversation", steps: [step("s1", { next: "s2" }), step("s2", { end: "Bye." })] }).success).toBe(true);
    expect(blockSchema.safeParse({ kind: "conversation", steps: [step("s1", { next: "s9" })] }).success).toBe(false);
    expect(blockSchema.safeParse({ kind: "conversation", steps: [step("s1", { next: "s1", end: "Both." })] }).success).toBe(false);
    expect(blockSchema.safeParse({ kind: "conversation", steps: [step("s1", {}), step("s1", { end: "Again." })] }).success).toBe(false);
  });

  it("counts Picture, whole and Picture beside words in the once-per-course photograph rule, and not a timeline's pictures", () => {
    const course = sampleCourse();
    expect(courseSchema.safeParse(course).success).toBe(true);
    const twice = structuredClone(course);
    twice.lessons[2].blocks.push({ kind: "image", photo: (course.lessons[2].blocks[0] as { photo: object }).photo } as never);
    expect(courseSchema.safeParse(twice).error?.issues[0].message).toMatch(/already used in this course/);
    const timeline = structuredClone(course);
    timeline.lessons[2].blocks.push({ kind: "timeline", events: [{ date: "2025", title: "Again", body: "The same picture.", picture: (course.lessons[2].blocks[0] as { photo: object }).photo }] } as never);
    expect(courseSchema.safeParse(timeline).success).toBe(true);
  });

  it("makes a sample with every new kind into both packages, carrying its new pictures and files", () => {
    const path = join(work, "block-sample.course.json");
    writeFileSync(path, JSON.stringify(sampleFile()));
    const draft = opened(sampleFile());
    expect(checks(draft, readMedia()).filter(check => check.stops)).toEqual([]);
    const files = courseFiles(courseSchema.parse(sampleCourse()));
    for (const address of ["/equity-toolkit-player/photos/lesson-05-2560.webp", "/equity-toolkit-player/photos/lesson-06-960.avif", "/equity-toolkit-player/photos/lesson-08-1600.webp",
      "/equity-toolkit-player/images/C4.webp", "/equity-toolkit-player/images/C5.webp", `/course-media/in-file/${SAMPLE_PORTRAIT}`, `/course-media/in-file/${SAMPLE_NOTES}`]) expect(files, address).toContain(address);
    const [web, scorm] = exportCourse(path, { out: join(work, "out") });
    for (const zip of [web, scorm]) {
      const data = readFileSync(zip.path), names = new Set<string>();
      // The names in the zip's list of files.
      const end = data.length - 22;
      let at = data.readUInt32LE(end + 16);
      for (let i = data.readUInt16LE(end + 10); i > 0; i--) { const length = data.readUInt16LE(at + 28); names.add(data.toString("utf8", at + 46, at + 46 + length)); at += 46 + length + data.readUInt16LE(at + 30) + data.readUInt16LE(at + 32); }
      for (const address of files) expect(names.has(address.slice(1)), `${zip.path}: ${address}`).toBe(true);
    }
  });
});

describe("the player draws the new blocks", () => {
  it("draws a table with its caption and headings, and stacks its rows on a narrow screen", () => {
    const html = page({ kind: "table", caption: "Answers by county", rowHeaders: true, columns: ["County", "Answered"], rows: [["Ramsey", "84"], ["Dakota", "58"]] }).view();
    expect(html).toContain("<caption>Answers by county</caption>");
    expect(html).toContain('<th scope="col" role="columnheader">County</th>');
    expect(html).toContain('<th scope="row" role="rowheader">Ramsey</th><td role="cell" data-label="Answered">84</td>');
    expect(style).toMatch(/@container \(max-width:36em\)\{[^@]*\.data-table td:before\{content:attr\(data-label\) ": "/);
    expect(style).toMatch(/\.data-table :is\(th,td\)\{[^}]*overflow-wrap:anywhere/);
  });

  it("draws a chart with its caption as its name, its values written on it, and a button that shows the numbers as a table", () => {
    const player = page({ kind: "barChart", caption: "Share who answered", unit: "%", values: [{ label: "Ramsey", value: 70 }, { label: "Dakota", value: 58 }] });
    const html = player.view();
    expect(html).toContain('<figcaption id="b-1-0-caption">Share who answered</figcaption>');
    expect(html.match(/<svg class="chart-(wide|narrow)" role="img" aria-labelledby="b-1-0-caption"/g)).toHaveLength(2);
    expect(html).toContain(">70%</text>");
    expect(html).toContain(">Ramsey</text>");
    expect(html).toContain('<button class="flat chart-toggle" aria-expanded="false" aria-controls="b-1-0-numbers">Show the numbers as a table</button>');
    expect(html).toMatch(/<div class="chart-numbers" id="b-1-0-numbers" data-shut><table class="data-table row-headers" role="table"><caption>Share who answered<\/caption>.*<th scope="row" role="rowheader">Ramsey<\/th><td role="cell" data-label="Value \(%\)">70%<\/td>/);
    // The button shows the table and says so; pressed again, it hides it.
    const numbers = fake(), block = Object.assign(fake(), { querySelector: () => numbers });
    numbers.attributes["data-shut"] = "";
    const button = fake([".chart-toggle"], {}, { ".learning-block": block });
    button.attributes["aria-expanded"] = "false";
    player.click(button);
    expect([button.attributes["aria-expanded"], "data-shut" in numbers.attributes, button.textContent]).toEqual(["true", false, "Hide the table of numbers"]);
    player.click(button);
    expect([button.attributes["aria-expanded"], "data-shut" in numbers.attributes]).toEqual(["false", true]);
    // Print and reading view keep the table: it is shut by the style, not taken out of the page.
    expect(style).toContain("@media print{.chart-numbers[data-shut]{display:block}");
    const line = page({ kind: "lineChart", caption: "People each month", values: [{ label: "Jan", value: 12 }, { label: "Feb", value: 18 }] }).view();
    expect(line).toContain('data-mark="line"');
    expect(line).toContain(">Jan</text>");
  });

  it("draws Picture, whole uncropped with its caption, credit and description, and gives focus back when its full picture closes", () => {
    const photo = { base: "/equity-toolkit-player/photos/lesson-05", alt: "An analyst reviews numbers on a screen.", width: 3840, height: 2560 };
    const player = page({ kind: "wholePicture", photo, caption: "Looking at the numbers.", credit: "Photograph: the team" });
    const html = player.view();
    expect(html).toMatch(/<figure class="whole"><picture>.*alt="An analyst reviews numbers on a screen\." width="3840" height="2560".*<\/picture><figcaption><span>Looking at the numbers\.<\/span><small class="credit">Photograph: the team<\/small><\/figcaption><\/figure>/);
    expect(html).toContain('<button class="flat picture-open" data-dialog="b-1-0-full" aria-haspopup="dialog">Open the full picture</button>');
    expect(html).toMatch(/<dialog class="picture-full" id="b-1-0-full" aria-label="Looking at the numbers\."><form method="dialog"><button class="picture-close">Close<\/button><\/form><img src="\/equity-toolkit-player\/photos\/lesson-05-2560\.webp" alt="An analyst/);
    expect(style).not.toMatch(/\.whole[^{]*\{[^}]*object-fit/);
    const dialog = player.element("#b-1-0-full");
    const button = fake([".picture-open"], { dialog: "b-1-0-full" });
    player.click(button);
    expect(dialog.open).toBe(true);
    dialog.open = false;
    player.fire("#b-1-0-full", "close");
    expect(button.focused).toEqual(["self"]);
  });

  it("puts the words of Picture beside words first, with the picture moving above them on a narrow screen", () => {
    const html = page({ kind: "pictureBeside", heading: "Listening", paragraphs: ["Words."], side: "right", photo: { src: "/course-media/in-file/a.webp", alt: "A circle of chairs.", width: 800, height: 1200 } }).view();
    expect(html).toMatch(/<div class="beside beside-right"><div class="beside-words"><h2>Listening<\/h2><p>Words\.<\/p><\/div><div class="beside-picture"><figure><img src="\/course-media\/in-file\/a\.webp" alt="A circle of chairs\."/);
    expect(style).toMatch(/@container \(max-width:44em\)\{[^@]*\.beside \.beside-picture\{grid-row:1\}\.beside \.beside-words\{grid-row:2\}/);
  });

  it("numbers part headings through the lesson, and starts again where asked", () => {
    const html = page(
      { kind: "divider", part: "Reading the data" }, { kind: "divider" }, { kind: "divider", part: "Acting on it" },
      { kind: "divider", part: "A fresh start", restart: true }, { kind: "divider", part: "Going on" },
    ).view();
    expect([...html.matchAll(/<h2 class="part-heading"><span class="part-number">(Part \d+):<\/span> ([^<]+)<\/h2>/g)].map(m => `${m[1]}: ${m[2]}`))
      .toEqual(["Part 1: Reading the data", "Part 2: Acting on it", "Part 1: A fresh start", "Part 2: Going on"]);
    expect(html).toContain('<hr class="divider">');
  });

  it("draws a timeline in order, with a date a computer can read where there is one", () => {
    const html = page(sampleCourse().lessons[2].blocks[3]).view();
    expect(html).toContain('<ol class="timeline"><li><p class="timeline-date"><time datetime="2024-03">March 2024</time></p><h3>First listening session</h3>');
    expect(html).toContain('<time datetime="2024-06-05">2024-06-05</time>');
    expect(html).toContain('<p class="timeline-date">Fall 2024</p>');
  });

  it("names each download's title, kind of file and length in its link", () => {
    const html = page(sampleCourse().lessons[2].blocks[4]).view();
    expect(html).toContain(">Download Planning sheet <span>(Word, 4 pages)</span></a>");
    expect(html).toContain(">Download Meeting notes <span>(Plain text, 1 KB)</span></a>");
  });

  it("draws the new looks of Key message and Quotation, with no quotation mark and an empty description on the portrait", () => {
    const html = page(...sampleCourse().lessons[0].blocks.slice(2, 6)).view();
    expect(html).toContain('<p class="statement statement-lines">');
    expect(html).toContain('<p class="statement statement-panel">');
    expect(html).toMatch(/<figure class="quote quote-panel"><blockquote>We were asked[^<]*<\/blockquote><figcaption class="with-face"><span class="face"><img src="\/equity-toolkit-player\/images\/C4\.webp" alt="" [^>]*><\/span><span class="quote-by"><span class="quote-who">A parent<\/span><span class="quote-role">Member of a community advisory group<\/span><\/span><\/figcaption><\/figure>/);
    expect(html).not.toMatch(/[“”"]We were asked/);
  });

  it("takes a practice conversation step by step: the response and the next step, focus on it, no score, and Start again", () => {
    const conversation = sampleCourse().lessons[3].blocks[0];
    const player = page(conversation);
    const first = player.view();
    expect(first).toContain('<div class="talk" data-talk="1-0"><section class="talk-now"><h3 tabindex="-1">Program lead</h3>');
    expect(first).toContain('<div class="talk-choices" role="group" aria-label="Choose what to say"><button class="talk-choice" data-choice="0">Who will read it, and have any of them seen it?</button>');
    const box = fake([], { talk: "1-0" });
    const choose = (n: number) => player.click(fake([".talk-choice"], { choice: String(n) }, { ".talk": box }));
    choose(0);
    expect(box.innerHTML).toContain('<ol class="talk-path" aria-label="The conversation so far"><li><h3>Program lead</h3>');
    expect(box.innerHTML).toContain('<p class="talk-response" id="talk-1-0-r0">Good question. Nobody outside the team has seen it yet.</p>');
    expect(box.innerHTML).toContain('<section class="talk-now"><h3 tabindex="-1" aria-describedby="talk-1-0-r0">Program lead</h3><div class="talk-line"><span class="face">');
    expect(box.innerHTML).toContain("What would you do before Friday?");
    expect(box.focused).toEqual([".talk-now h3"]);
    choose(0);
    choose(1);
    expect(box.innerHTML).toContain("The conversation ends here");
    expect(box.innerHTML).toContain("You have a way to check the next letter too.");
    expect(box.innerHTML).not.toMatch(/score|points|correct|\d+ of \d+/i);
    expect(box.innerHTML).toContain('<button class="flat talk-restart">Start again</button>');
    player.click(fake([".talk-restart"], {}, { ".talk": box }));
    expect(box.innerHTML).not.toContain("talk-path");
    expect(box.innerHTML).toContain("We need to send this letter out on Friday.");
    expect(box.focused).toHaveLength(4);
  });
});

describe("the checks name what a learner would miss, with Go to", () => {
  const lesson = (blocks: Block[]) => {
    let draft = newCourse("Checks");
    const id = draft.course.lessons[0].id;
    for (const block of blocks) draft = must(draft, { type: "insertBlocks", lesson: id, index: draft.course.lessons[0].blocks.length, blocks: [block] });
    return draft;
  };
  const step = (id: string, ...nexts: (string | undefined)[]) => ({ id, role: `Speaker ${id}`, says: "Words.", choices: nexts.map((next, i) => ({ text: `Choice ${i + 1}`, response: "Reply.", ...(next ? { next } : { end: "The end." }) })) });

  it("names an empty cell, a one-column table, a 13-value chart, a step no choice reaches and a loop with no way out", () => {
    const draft = lesson([
      { kind: "table", caption: "Costs", columns: ["Item", "Cost"], rows: [["Rent", ""], ["Food", "120"]] },
      { kind: "table", caption: "Names", columns: ["Name"], rows: [["Ana"], ["Bo"]] },
      { kind: "barChart", caption: "Too many", values: Array.from({ length: 13 }, (_, i) => ({ label: `Month ${i + 1}`, value: i })) },
      { kind: "lineChart", caption: "Mixed", unit: "%", values: [{ label: "", value: 1 }, { label: "B", value: 2, unit: "people" }] },
      { kind: "conversation", steps: [step("s1", "s2", "s2"), step("s2", "s3", "s1"), step("s3", "s2", "s2"), step("s4", undefined, undefined)] },
    ]);
    const list = checks(draft);
    const blocks = draft.course.lessons[0].blocks;
    const about = (index: number, rule: string) => list.filter(item => item.rule === rule && item.block === blocks[index].key && item.lesson === draft.course.lessons[0].id).map(item => item.message);
    expect(about(1, "tables")).toEqual([expect.stringMatching(/an empty cell: row 1, Cost/)]);
    expect(about(2, "tables")).toEqual([expect.stringMatching(/one column/)]);
    expect(about(3, "charts")).toEqual([expect.stringMatching(/13 values.*12 or fewer/)]);
    expect(about(4, "charts")).toEqual([expect.stringMatching(/value 1 has no label/), expect.stringMatching(/mixes units \(%, people\)/)]);
    expect(about(5, "conversations")).toEqual([
      expect.stringMatching(/^Step 1 \(Speaker s1\) has no way out/), expect.stringMatching(/^Step 2 \(Speaker s2\) has no way out/),
      expect.stringMatching(/^Step 3 \(Speaker s3\) has no way out/), expect.stringMatching(/^Step 4 \(Speaker s4\) cannot be reached/),
    ]);
    // Each is named with its lesson and block, which Go to opens; the where says which block it is.
    for (const item of list.filter(item => ["tables", "charts", "conversations"].includes(item.rule))) expect(item.where).toMatch(/^Lesson 1, Lesson 1: block \d+, /);
  });

  it("finds nothing to say about a sound conversation, table or chart", () => {
    expect(conversationProblems([step("s1", "s2", undefined), step("s2", "s1", undefined)])).toEqual([]);
    expect(tableProblems({ kind: "table", caption: "C", columns: ["A", "B"], rows: [["1", "2"]] })).toEqual([]);
    expect(chartProblems({ kind: "barChart", caption: "C", unit: "%", values: [{ label: "A", value: 1 }, { label: "B", value: 2, unit: "%" }] })).toEqual([]);
  });

  it("warns when a smaller heading comes first, and counts part headings and timelines", () => {
    expect(headingLevels({ kind: "text", heading: "Small", level: 3, paragraphs: [] })).toEqual([3]);
    expect(headingLevels({ kind: "divider", part: "Reading the data" })).toEqual([2]);
    expect(headingLevels({ kind: "divider" })).toEqual([]);
    expect(headingLevels({ kind: "timeline", events: [{ date: "2024", title: "A", body: "B" }] })).toEqual([3]);
    const draft = lesson([{ kind: "text", heading: "Small first", level: 3, paragraphs: [] }]);
    expect(checks(draft).some(item => item.rule === "headings" && item.block === draft.course.lessons[0].blocks[1].key)).toBe(true);
  });
});

describe("the builder offers the new blocks", () => {
  const media = readMedia();
  function inBuilder(draft: Draft, child: ReturnType<typeof createElement>) {
    const value: Builder = {
      draft, media, edit: action => { const result = apply(draft, action); return { ok: !result.refused, message: result.refused ?? "", draft: result.draft }; },
      say: () => undefined, files: {}, addOwn: async () => ({ ok: false, message: "" }),
    };
    return renderToStaticMarkup(createElement(BuilderContext.Provider, { value }, child));
  }

  it("lists every new kind in Add a block with a description, under Find a block", () => {
    const draft = newCourse("Library");
    const html = inBuilder(draft, createElement(LessonEditor, { lesson: draft.course.lessons[0], number: 1, total: 1 }));
    for (const kind of NEW) {
      const entry = KINDS.find(item => item.kind === kind)!;
      expect(entry.about.length, kind).toBeGreaterThan(20);
      expect(html, kind).toContain(`data-kind="${kind}"><strong>${entry.name.replace(/'/g, "&#x27;")}</strong><span>${entry.about.replace(/'/g, "&#x27;")}</span>`);
    }
    expect(html).toContain('<label for="cb-find-kind">Find a block</label><input id="cb-find-kind" type="search"');
    expect(html).toContain('aria-describedby="cb-find-kind-count"');
    expect(html).toContain('<p class="cb-help" id="cb-find-kind-count" role="status"></p>');
  });

  it("finds a block by its name or description, and says how many match", () => {
    expect(findKinds("chart").map(entry => entry.kind)).toEqual(["barChart", "lineChart"]);
    expect(findKinds("picture").map(entry => entry.kind)).toEqual(expect.arrayContaining(["wholePicture", "pictureBeside", "timeline"]));
    expect(findKinds("Conversation").map(entry => entry.kind)).toEqual(["conversation"]);
    // A word that names only a group finds the kinds in it.
    expect(findKinds("activities").length).toBe(KINDS.filter(entry => entry.group === "Questions and activities").length);
    expect(findKinds("").length).toBe(KINDS.length);
    expect(foundKinds(2, "chart")).toBe("2 kinds of block match “chart”.");
    expect(foundKinds(1, "timeline")).toBe("1 kind of block matches “timeline”.");
    expect(foundKinds(0, "zebra")).toBe("No kind of block matches “zebra”. Try another word.");
    expect(foundKinds(KINDS.length, "")).toBe(`All ${KINDS.length} kinds of block are shown.`);
  });

  it("changes Numbered list to Bulleted list and back with every point kept, and pictures and charts within their families", () => {
    let draft = newCourse("Lists");
    const lesson = draft.course.lessons[0].id;
    draft = must(draft, { type: "insertBlocks", lesson, index: 1, blocks: [{ kind: "numbered", heading: "Steps", intro: "In order.", items: ["One.", "Two.", "Three."] }] });
    const key = draft.course.lessons[0].blocks[1].key;
    draft = must(draft, { type: "changeKind", lesson, block: key, kind: "bulleted" });
    expect(draft.course.lessons[0].blocks[1].block).toEqual({ kind: "bulleted", heading: "Steps", intro: "In order.", items: ["One.", "Two.", "Three."] });
    draft = must(draft, { type: "changeKind", lesson, block: key, kind: "numbered" });
    expect(draft.course.lessons[0].blocks[1].block).toEqual({ kind: "numbered", heading: "Steps", intro: "In order.", items: ["One.", "Two.", "Three."] });
    const chart = { kind: "barChart" as const, caption: "C", unit: "%", values: [{ label: "A", value: 1 }] };
    expect(changeKind(chart, "lineChart")).toEqual({ block: { ...chart, kind: "lineChart" }, lost: [], added: [] });
    const beside = { kind: "pictureBeside" as const, heading: "H", paragraphs: ["P."], photo: { src: "/a.webp", alt: "A desk by a window.", width: 10, height: 10 }, caption: "C" };
    expect(changeKind(beside, "wholePicture")).toEqual({ block: { kind: "wholePicture", photo: beside.photo, caption: "C" }, lost: ["The heading: “H”", "Paragraph 1: “P.”"], added: [] });
  });

  it("counts the new picture blocks in the photograph rule: a photograph used once is refused again, and a copy waits for its own", () => {
    let draft = opened(sampleFile());
    const lesson = draft.course.lessons[2];
    const used = (lesson.blocks[0].block as Extract<Block, { kind: "wholePicture" }>).photo;
    expect(refused(draft, { type: "set", target: { at: "block", lesson: lesson.id, block: lesson.blocks[1].key }, path: ["photo"], value: used })).toMatch(/can be used once in a course/);
    expect(refused(draft, { type: "insertBlocks", lesson: lesson.id, index: 0, blocks: [{ kind: "image", photo: used }] })).toMatch(/can be used once in a course/);
    draft = must(draft, { type: "duplicateBlock", lesson: lesson.id, block: lesson.blocks[1].key });
    const copy = draft.course.lessons[2].blocks[2].block as Extract<Block, { kind: "pictureBeside" }>;
    expect("base" in copy.photo && copy.photo.base.startsWith("/course-media/to-add/photos/")).toBe(true);
    // A card for each new picture block offers its photograph with no part to keep in view: it is never cropped.
    const card = inBuilder(draft, createElement(BlockCard, { lesson: draft.course.lessons[2], entry: draft.course.lessons[2].blocks[0], index: 0, count: 3, onDelete: () => undefined, selecting: false, selected: false, onSelect: () => undefined }));
    expect(card).toContain("Description of the photograph");
    expect(card).not.toContain("Part to keep in view");
    const image = inBuilder(draft, createElement(BlockCard, { lesson: draft.course.lessons[2], entry: { key: "x", background: "white", block: { kind: "image", photo: { base: "/equity-toolkit-player/photos/lesson-09", alt: "A desk.", width: 3840, height: 2560 } } }, index: 0, count: 1, onDelete: () => undefined, selecting: false, selected: false, onSelect: () => undefined }));
    expect(image).toContain("Part to keep in view");
  });

  it("edits a table cell by cell, with spreadsheet paste, and a conversation's steps with a destination for each choice", () => {
    const table = { columns: ["County", "Answered"], rows: [["Ramsey", "84"]] };
    expect(pasteCells(table, 0, 0, "Dakota\t58\nScott\t40\textra\n")).toEqual({ table: { columns: ["County", "Answered", ""], rows: [["Dakota", "58", ""], ["Scott", "40", "extra"]] }, rows: 2, columns: 3, cut: false });
    expect(pasteCells(table, 0, 0, "just words")).toBeNull();
    expect(addColumn(table)).toEqual({ columns: ["County", "Answered", ""], rows: [["Ramsey", "84", ""]] });
    expect(moveColumn(table, 0, 1)).toEqual({ columns: ["Answered", "County"], rows: [["84", "Ramsey"]] });
    expect(removeRow(table, 0)).toBeNull();
    expect([readAmount("45%"), readAmount("$1,200"), readAmount("38 people"), readAmount("none")]).toEqual([{ value: 45, unit: "%" }, { value: 1200, unit: "$" }, { value: 38, unit: "people" }, null]);
    let draft = newCourse("Talk");
    const id = draft.course.lessons[0].id;
    draft = must(draft, { type: "addBlock", lesson: id, index: 1, kind: "conversation" });
    const target = { at: "block" as const, lesson: id, block: draft.course.lessons[0].blocks[1].key };
    const steps = () => (draft.course.lessons[0].blocks[1].block as Extract<Block, { kind: "conversation" }>).steps;
    draft = must(draft, { type: "insert", target, path: ["steps"], value: { ...steps()[0], id: "s2" } });
    draft = must(draft, goTo(target, steps(), 0, 0, "s2"));
    expect(steps()[0].choices[0]).toEqual({ text: steps()[0].choices[0].text, response: steps()[0].choices[0].response, next: "s2" });
    draft = must(draft, removeStep(target, steps(), 1));
    expect(steps()).toHaveLength(1);
    expect(steps()[0].choices[0].next).toBeUndefined();
    expect(typeof steps()[0].choices[0].end).toBe("string");
    const html = inBuilder(draft, createElement(BlockCard, { lesson: draft.course.lessons[0], entry: draft.course.lessons[0].blocks[1], index: 1, count: 2, onDelete: () => undefined, selecting: false, selected: false, onSelect: () => undefined }));
    expect(html).toContain("Step 1, choice 1: then");
    expect(html).toContain("End the conversation, with a closing message");
    expect(html).toContain(">Closing message<");
    expect(toCourse(draft).lessons[0].blocks[1].kind).toBe("conversation");
  });

  it("makes a timeline event for each line pasted into an event's title", () => {
    let draft = newCourse("Dates");
    const id = draft.course.lessons[0].id;
    draft = must(draft, { type: "addBlock", lesson: id, index: 1, kind: "timeline" });
    const target = { at: "block" as const, lesson: id, block: draft.course.lessons[0].blocks[1].key };
    const events = (draft.course.lessons[0].blocks[1].block as Extract<Block, { kind: "timeline" }>).events;
    const made = pasteIntoList({ target, path: ["events"], list: events, index: 0, part: ["title"], before: "", after: "", text: "First session\nSurvey sent\nPlan shared" })!;
    draft = must(draft, made.action);
    expect((draft.course.lessons[0].blocks[1].block as Extract<Block, { kind: "timeline" }>).events.map(event => event.title)).toEqual(["First session", "Survey sent", "Plan shared", STARTER.eventTitle]);
  });
});
