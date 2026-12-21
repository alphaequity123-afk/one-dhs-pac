import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { describe, it, expect } from "vitest";
import { blockToRise, lessonBlocks, lessonToRise, packToRise, withGates, withoutGates, DEFAULT_LABELS, GATED_KINDS } from "../lib/rise/from-pack";
import { htmlToText, parseSafeHtml, sanitizeHtml } from "../lib/rise/html";
import { blockStrings, blocksPlainText, mapBlockStrings } from "../lib/rise/text";
import { courseFormat, interactiveCounts, isInteractive } from "../lib/rise/classify";
import type { CoursePack, PackLesson, RiseBlock } from "../lib/rise/types";

const lesson: PackLesson = {
  id: "l1", title: "First", summary: "What this lesson is for.", minutes: 8,
  learning: { objective: "Name the idea.", objectives: ["Name the idea.", "Use the idea."], takeaways: ["Keep this."], evidence: "A short practice.", appliedNextStep: "Try it once." },
  blocks: [
    { type: "text", heading: "Opening", body: "<p>Plain <strong>words</strong> &amp; a <a href=\"https://example.org/a\">link</a>.</p><script>alert(1)</script>" },
    { type: "image", src: "/images/x.jpg", alt: "People at a table.", caption: "A caption." },
    { type: "statement", body: "One sentence." },
    { type: "quote", text: "Said once.", cite: "A person" },
    { type: "list", heading: "Steps", ordered: true, items: ["One", "Two"] },
    { type: "list", items: ["Loose", "Points"] },
    { type: "accordion", heading: "Open these", items: [{ title: "T1", body: "<p>B1</p>" }] },
    { type: "tabs", tabs: [{ label: "L1", body: "Tab body" }] },
    { type: "flashcards", heading: "Terms", cards: [{ front: "Front", back: "<p>Back</p>" }] },
    { type: "timeline", heading: "Years", events: [{ year: "1990", title: "ADA", body: "Signed." }] },
    { type: "knowledgeCheck", id: "k1", question: "Which?", options: [{ text: "A", correct: false }, { text: "B", correct: true }], feedbackCorrect: "Because B.", feedbackIncorrect: "Look again at B." },
    { type: "sorting", id: "s1", heading: "Sort", categories: ["Left", "Right"], items: [{ text: "x", category: "Right" }, { text: "y", category: "Left" }] },
    { type: "leaderMove", heading: "Move", control: "You control this.", failure: "This fails.", next: "Do this next." },
    { type: "artifact", kind: "invitation", label: "Example", title: "An invitation", summary: "Shows how.", fields: [{ label: "When", value: "Tuesday" }], action: "Adapt it." },
  ],
  scenario: { context: "A meeting.", prompt: "What now?", options: [{ label: "Wait", response: "Waiting delays." }, { label: "Ask", response: "Asking helps.", recommended: true }] },
  transfer: { prompt: "Where will you use this?", options: ["In a meeting", "In a plan"] },
};
const pack: CoursePack = { course: { id: "c1", title: "Course", subtitle: "About it.", scope: "For staff.", seriesLabel: "Series", coverImage: "/images/c.jpg", coverAlt: "Cover", learning: { objectives: ["O1"] }, lessons: [lesson] }, sources: [{ title: "Source", href: "https://example.org/s", note: "Why it is used." }] };

describe("course pack to Rise blocks", () => {
  const blocks = lessonBlocks(lesson);
  const of = <K extends RiseBlock["kind"]>(kind: K) => blocks.filter((block): block is Extract<RiseBlock, { kind: K }> => block.kind === kind);

  it("maps every pack block type and the lesson's own parts, in order", () => {
    expect(blocks.map(block => block.kind)).toEqual(["list", "html", "image", "statement", "quote", "numbered", "list", "accordion", "tabs", "flashcards", "timeline", "check", "sorting", "leaderMove", "artifact", "scenario", "list", "list", "list"]);
    expect(of("list").map(block => block.role)).toEqual(["objectives", undefined, "keyPoints", "practice", "reflection"]);
    expect(of("list")[0]).toMatchObject({ heading: DEFAULT_LABELS.objectives, items: ["Name the idea.", "Use the idea."] });
    expect(of("quote")[0]).toEqual({ kind: "quote", text: "Said once.", who: "A person" });
    expect(of("numbered")[0].items).toEqual(["One", "Two"]);
    expect(of("leaderMove")[0].parts).toEqual([{ label: "Within your responsibility", text: "You control this." }, { label: "What could go wrong", text: "This fails." }, { label: "A next step", text: "Do this next." }]);
    expect(of("artifact")[0]).toMatchObject({ artifact: "invitation", title: "An invitation", fields: [{ label: "When", value: "Tuesday" }], action: "Adapt it." });
    expect(of("list")[4]).toMatchObject({ heading: "Applying the learning", intro: "Where will you use this?", items: ["In a meeting", "In a plan"] });
  });

  it("keeps the marked answer and the pack's feedback exactly", () => {
    const check = of("check")[0];
    expect(check.options).toEqual([{ text: "A" }, { text: "B", correct: true }]);
    expect(check.right).toBe("Because B.");
    expect(check.wrong).toBe("Look again at B.");
  });

  it("presents a check with no marked answer as a reflection, never choosing one", () => {
    const open = blockToRise({ type: "knowledgeCheck", id: "k2", question: "Which?", options: [{ text: "A", correct: false }, { text: "B", correct: false }], feedbackCorrect: "Note one.", feedbackIncorrect: "" });
    expect(open).toEqual({ kind: "reflection", heading: "Check your understanding", question: "Which?", options: ["A", "B"], notes: ["Note one."] });
  });

  it("turns sorting categories into indexes and refuses an item with no category", () => {
    expect(of("sorting")[0]).toMatchObject({ categories: ["Left", "Right"], items: [{ text: "x", category: 1 }, { text: "y", category: 0 }], done: DEFAULT_LABELS.sortingDone });
    expect(() => blockToRise({ type: "sorting", id: "s", categories: ["A"], items: [{ text: "x", category: "B" }] })).toThrow(/no matching category/);
  });

  it("maps the scenario with the recommended option as best", () => {
    expect(of("scenario")[0]).toEqual({ kind: "scenario", title: "Practice situation", setup: "A meeting.", question: "What now?", options: [{ text: "Wait", feedback: "Waiting delays." }, { text: "Ask", feedback: "Asking helps.", best: true }] });
  });

  it("places continue gates only before a block the learner answers", () => {
    const gated = lessonToRise(lesson).blocks;
    const gates = gated.flatMap((block, i) => block.kind === "continue" ? [i] : []);
    expect(gates).toHaveLength(3);
    for (const i of gates) { expect(i).toBeGreaterThan(0); expect(GATED_KINDS.has(gated[i + 1].kind)).toBe(true); expect(gated[i - 1].kind).not.toBe("continue"); }
    expect(withoutGates(gated)).toEqual(blocks);
    expect(withGates(withGates(blocks))).toEqual(gated);
    expect(lessonToRise({ ...lesson, blocks: [{ type: "statement", body: "Only this." }], scenario: undefined, transfer: undefined, learning: undefined }).blocks.some(block => block.kind === "continue")).toBe(false);
  });

  it("builds the course cover from the pack's own fields", () => {
    const course = packToRise(pack);
    expect(course).toMatchObject({ id: "c1", title: "Course", eyebrow: "Series", summary: "About it.", description: ["For staff."], cover: { src: "/images/c.jpg", alt: "Cover" }, outcomes: ["O1"], sources: pack.sources });
    expect(course.sections[0].lessons[0]).toMatchObject({ id: "l1", title: "First", summary: "What this lesson is for.", minutes: 8 });
  });

  it("keeps authored wording and drops only markup outside the allow-list", () => {
    const html = of("html")[0].html;
    expect(html).toBe("<p>Plain <strong>words</strong> &amp; a <a href=\"https://example.org/a\">link</a>.</p>");
    expect(htmlToText(html)).toBe("Plain words & a link (https://example.org/a).");
    expect(sanitizeHtml("No markup here, 3 < 4.")).toBe("No markup here, 3 < 4.");
    expect(sanitizeHtml('<p onclick="x()">Hi <img src=x onerror=alert(1)> <a href="javascript:alert(1)">there</a></p>')).toBe("<p>Hi  <a>there</a></p>");
    expect(JSON.stringify(parseSafeHtml("<div><iframe src=x></iframe><em>kept</em></div>"))).toBe('[{"tag":"em","children":["kept"]}]');
  });

  it("loses no words: every pack string is in the blocks", () => {
    const text = blocksPlainText(blocks);
    for (const phrase of ["Plain words & a link", "A caption.", "One sentence.", "Said once.", "A person", "T1", "B1", "L1", "Tab body", "Front", "Back", "1990", "ADA", "Signed.", "Which?", "Because B.", "Look again at B.", "Left", "Right", "You control this.", "Tuesday", "Adapt it.", "A meeting.", "Waiting delays.", "Asking helps.", "Keep this.", "A short practice.", "Try it once.", "In a plan"]) expect(text).toContain(phrase);
    expect(blockStrings({ kind: "image", image: { src: "/x", alt: "Alt words" }, caption: "Cap" })).toEqual(["Cap"]);
    expect(mapBlockStrings(of("check")[0], value => value.toUpperCase())).toMatchObject({ question: "WHICH?", options: [{ text: "A" }, { text: "B", correct: true }], right: "BECAUSE B." });
  });

  it("classifies from the blocks", () => {
    expect(isInteractive(blocks)).toBe(true);
    expect(interactiveCounts(blocks)).toEqual({ check: 1, reflection: 0, sorting: 1, scenario: 1, flashcards: 1, accordion: 1, tabs: 1 });
    const reading: RiseBlock[] = [{ kind: "html", html: "<p>Text</p>" }, { kind: "statement", text: "Words" }];
    expect(courseFormat([reading])).toBe("reading");
    expect(courseFormat([reading, blocks])).toBe("interactive");
    expect(courseFormat([blocks], "reading")).toBe("reading");
    expect(courseFormat([reading], "interactive")).toBe("interactive");
  });
});

type SnapshotLesson = { id: string; legacyId: string; href: string; summary: string; sourceSha256: string; readingSha256: string; blocks: RiseBlock[] };
type Snapshot = { courses: Array<{ courseId: string; sources: Array<{ title: string; href: string; note: string }>; lessons: SnapshotLesson[] }>; unmatched: string[] };
const unzip = (name: string) => JSON.parse(gunzipSync(readFileSync(`data/kb/source/${name}`)).toString("utf8"));

describe("lesson block snapshot: nothing in the reading is lost", () => {
  const snapshot = unzip("course-lesson-blocks.json.gz") as Snapshot;
  const reading = unzip("course-lesson-reading.json.gz") as { entries: Array<{ legacyId: string; href: string; sourceSha256: string; body: string }> };
  const byHref = new Map(reading.entries.map(entry => [entry.href, entry]));
  // Labels the reading prints around fields; they are not pack wording.
  const LABELS = new Set(["Check your understanding", "Answer review", "Feedback for the correct response", "Feedback for another response", "Available categories", "Items to categorize", "Prompt", "Explanation",
    "Within your responsibility", "What could go wrong", "A next step", "Learning objective", "Learning objectives", "Key points", "Practice and reflection", "Practice situation", "Response to this choice", "Applying the learning", "Sources"]);
  const squash = (text: string) => htmlToText(text).replace(/\s+/g, " ").trim();
  const core = (paragraph: string) => squash(paragraph.replace(/^Option \d+(?: — recommended response)?: /, "").replace(/^Correct response: /, "").replace(/^Category: /, "").replace(/^(?:•|\d+\.) /, "").replace(/^\((\S+)\)$/, "$1"));

  it("holds every one of the 3,838 lessons, each tied to the reading made from the same pack", () => {
    const lessons = snapshot.courses.flatMap(course => course.lessons);
    expect(snapshot.unmatched).toEqual([]);
    expect(lessons).toHaveLength(3838);
    expect(new Set(lessons.map(item => item.href)).size).toBe(3838);
    for (const item of lessons) {
      const entry = byHref.get(item.href)!;
      expect(entry.legacyId).toBe(item.legacyId);
      expect(entry.sourceSha256).toBe(item.sourceSha256);
      expect(createHash("sha256").update(entry.body).digest("hex")).toBe(item.readingSha256);
    }
  });

  it("contains every paragraph of every lesson's reading text", () => {
    let lessons = 0, paragraphs = 0;
    const missing: string[] = [];
    for (const course of snapshot.courses) for (const item of course.lessons) {
      lessons++;
      const strings = [item.summary, ...item.blocks.flatMap(blockStrings), ...course.sources.flatMap(source => [source.title, source.note, source.href])];
      const haystack = `\n${strings.map(squash).join("\n")}\n`;
      for (const paragraph of byHref.get(item.href)!.body.split(/\n{2,}/)) {
        if (LABELS.has(paragraph.trim())) continue;
        for (const line of paragraph.split("\n")) {
          const wanted = core(line);
          if (!wanted) continue;
          paragraphs++;
          if (!haystack.includes(wanted)) missing.push(`${item.href}: ${wanted.slice(0, 120)}`);
        }
      }
    }
    expect({ lessons, missing: missing.slice(0, 10), missingCount: missing.length }).toEqual({ lessons: 3838, missing: [], missingCount: 0 });
    expect(paragraphs).toBeGreaterThan(200000);
  });

  it("keeps each check's marked answer as the reading states it", () => {
    let checks = 0;
    for (const course of snapshot.courses) for (const item of course.lessons) {
      const body = byHref.get(item.href)!.body;
      for (const block of item.blocks) if (block.kind === "check") {
        checks++;
        const marked = block.options.filter(option => option.correct);
        expect(marked.length).toBeGreaterThan(0);
        for (const option of marked) expect(body).toContain(`Correct response: ${option.text}`);
      }
    }
    expect(checks).toBeGreaterThan(3000);
  });

  it("has continue gates only in front of a check, a sorting activity or the practice situation", () => {
    for (const course of snapshot.courses) for (const item of course.lessons) item.blocks.forEach((block, i) => {
      if (block.kind !== "continue") return;
      expect(i).toBeGreaterThan(0);
      expect(GATED_KINDS.has(item.blocks[i + 1]?.kind)).toBe(true);
    });
  });
});
