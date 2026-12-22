import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BuilderContext, type Builder } from "@/components/course-builder/context";
import { Courses } from "@/components/course-builder/courses";
import { FindView } from "@/components/course-builder/find";
import { BlockCard, LessonEditor, Selected } from "@/components/course-builder/lesson-editor";
import { NotesFor, NotesView } from "@/components/course-builder/notes";
import { Outline, placesFor } from "@/components/course-builder/outline";
import { PasteBox } from "@/components/course-builder/paste-box";
import { ReviewLesson, ReviewOutline } from "@/components/course-builder/review";
import { apply, newCourse, openFile, type Action, type Draft, type Note } from "@/lib/courses/builder/draft";

/**
 * The writing screens of package 3, drawn on the server: every new control is labelled with the lesson, section or
 * block it acts on, and a copy for review shows its words with no field to edit them.
 */
const toolkit = JSON.parse(readFileSync("data/courses/equity-analysis-toolkit.json", "utf8"));
const open = (value: unknown): Draft => { const opened = openFile(value); if (!opened.ok) throw new Error(opened.problem); return opened.draft; };
const must = (draft: Draft, action: Action): Draft => { const result = apply(draft, action); if (result.refused) throw new Error(result.refused); return result.draft; };
const note = (id: string, text: string, extra: Partial<Note> = {}): Note => ({ id, text, time: 1_800_000_000_000, ...extra });
const nothing = () => undefined;

function inBuilder(draft: Draft, child: ReactNode, review = false) {
  const value: Builder = {
    draft, media: { photos: [], recordings: [], portraits: [], downloads: [] },
    edit: action => { const result = apply(draft, action); return { ok: !result.refused, message: result.refused ?? "", draft: result.draft }; },
    say: nothing, files: {}, addOwn: async () => ({ ok: false, message: "" }), review,
  };
  return renderToStaticMarkup(createElement(BuilderContext.Provider, { value }, child));
}
const words = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
const attr = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1]?.replace(/&quot;/g, '"').replace(/&amp;/g, "&");
/** Each button's name: its aria-label, or else its words. */
const buttons = (html: string) => [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].map(m => attr(m[1], "aria-label") ?? words(m[2]));
/** Each select, text field and box with the words of its label. */
function labelled(html: string): { tag: string; label: string }[] {
  const labels = new Map([...html.matchAll(/<label[^>]*for="([^"]+)"[^>]*>(.*?)<\/label>/g)].map(m => [m[1], words(m[2])]));
  return [...html.matchAll(/<(select|textarea|input)([^>]*)>/g)].flatMap(m => {
    if (/type="(hidden|file)"/.test(m[2])) return [];
    const id = attr(m[2], "id");
    // A label around the field: the nearest <label> before it that has not closed yet.
    const opened = html.lastIndexOf("<label", m.index), closed = html.lastIndexOf("</label>", m.index);
    const around = opened > closed && !/^<label[^>]*\sfor=/.test(html.slice(opened)) ? words(html.slice(opened, html.indexOf("</label>", m.index))) : "";
    const label = (id && labels.get(id)) || around || attr(m[2], "aria-label") || "";
    return [{ tag: m[0], label }];
  });
}

/** A course of three lessons in two sections, with a note on a block. */
function course(): Draft {
  let draft = newCourse("Meeting a new colleague");
  draft = must(draft, { type: "addLesson", title: "Who to ask" });
  draft = must(draft, { type: "addSection", name: "Going further", at: 2, lesson: "Plain words" });
  draft = must(draft, { type: "addBlock", lesson: "lesson-1", index: 1, kind: "accordion" });
  draft = must(draft, { type: "addNotes", notes: [{ lesson: "lesson-1", block: draft.course.lessons[0].blocks[1].key, note: note("n1", "Shorten the panels.", { by: "Sam" }) }] });
  return draft;
}

describe("the outline", () => {
  it("shows each section with its lessons beneath it, in one ordered outline", () => {
    const html = inBuilder(course(), createElement(Outline, { onOpen: nothing, onDelete: nothing }));
    const sections = [...html.matchAll(/<li class="cb-outline-section" aria-label="([^"]+)">/g)].map(m => m[1]);
    expect(sections).toEqual(["Section: Lessons", "Section: Going further"]);
    const order = [...html.matchAll(/data-lesson-id="([^"]+)"/g)].map(m => m[1]);
    expect(order).toEqual(["lesson-1", "who-to-ask", "plain-words"]);
  });

  it("names the lesson or section in every control it adds", () => {
    const html = inBuilder(course(), createElement(Outline, { onOpen: nothing, onDelete: nothing }));
    const names = buttons(html);
    for (const tool of ["Duplicate", "Move up", "Move down", "Delete", "Open"]) {
      const lessons = names.filter(name => name.startsWith(tool) && /lesson \d/.test(name));
      expect(lessons, tool).toHaveLength(3);
    }
    expect(names).toContain("Duplicate: lesson 2, Who to ask");
    expect(names).toContain("Move lesson 1, Lesson 1 to the chosen place");
    expect(names).toContain("Add a lesson here, after lesson 1, Lesson 1");
    expect(names).toContain("Add a section here, after lesson 1, Lesson 1");
    expect(names).toContain("Add a lesson here, at the top of the section “Going further”");
    expect(names).toContain("Move up: section 2, Going further, with its lessons");
    expect(names).toContain("Move down: section 1, Lessons, with its lessons");
    expect(names.some(name => /^Notes for authors.*: lesson 2, Who to ask$/.test(name))).toBe(true);
    // Every select and field has a label, and the Move to lists name their lesson.
    const fields = labelled(html);
    for (const field of fields) expect(field.label, field.tag).not.toBe("");
    expect(fields.filter(field => field.tag.startsWith("<select")).map(field => field.label)).toEqual([
      "Move to: lesson 1, Lesson 1", "Move to: lesson 2, Who to ask", "Move to: lesson 3, Plain words",
    ]);
  });

  it("lists the places a lesson can move to by position and the lesson before it", () => {
    const places = (lesson: string) => placesFor(course().course, lesson).map(place => place.label);
    expect(places("who-to-ask")).toEqual([
      "Position 1, first in “Lessons”", "Position 2, after “Lesson 1”", "Position 2, first in “Going further”", "Position 3, after “Plain words”",
    ]);
    // A section with no lessons yet is offered as a place too; the lesson's own section, where it is alone, is where it is now.
    const empty = { ...course().course, sections: [...course().course.sections, "Later"] };
    expect(placesFor(empty, "plain-words").map(place => place.label)).toEqual([
      "Position 1, first in “Lessons”", "Position 2, after “Lesson 1”", "Position 3, after “Who to ask”", "In “Later”",
    ]);
  });
});

describe("a lesson", () => {
  const draft = course();
  const lesson = draft.course.lessons[0];
  it("names the block in Change to, Move to another lesson and Notes for authors", () => {
    const html = inBuilder(draft, createElement(LessonEditor, { lesson, number: 1, total: 3 }));
    const fields = labelled(html);
    for (const field of fields) expect(field.label, field.tag).not.toBe("");
    const labels = fields.map(field => field.label);
    // Text changes to a numbered list; Panels to tabs or steps.
    expect(labels).toContain("Change to: block 1, Text");
    expect(labels).toContain("Change to: block 2, Panels");
    expect(labels).toContain("Move to another lesson: block 2, Panels");
    const names = buttons(html);
    expect(names).toContain("Change block 2, Panels, to the kind chosen");
    expect(names).toContain("Move block 1, Text to the lesson chosen");
    expect(names.filter(name => name.startsWith("Notes for authors"))).toEqual([
      "Notes for authors: lesson 1, Lesson 1", "Notes for authors: block 1, Text", "Notes for authors (1 open): block 2, Panels",
    ].map(name => expect.stringContaining(name.split(":")[1].trim())));
    expect(names).toContain("Select blocks");
    expect(names).toContain("Move into this section: lesson 1, Lesson 1");
    // The library offers pasted text beside the kinds of block.
    expect(names).toContain("Paste text");
  });

  it("shows a labelled box on each block while selecting, and names what is selected", () => {
    const entry = lesson.blocks[1];
    const card = inBuilder(draft, createElement(BlockCard, { lesson, entry, index: 1, count: 2, onDelete: nothing, selecting: true, selected: true, onSelect: nothing }));
    expect(labelled(card).find(field => /type="checkbox"/.test(field.tag))?.label).toBe("Select block 2, Panels");
    const bar = inBuilder(draft, createElement(Selected, { lesson, chosen: [entry.key], onDone: nothing, onAsk: nothing }));
    expect(words(bar)).toContain("1 of 2 blocks selected: block 2");
    expect(buttons(bar)).toEqual(["Move", "Give them this background", "Duplicate the selected blocks", "Delete the selected blocks"]);
    for (const field of labelled(bar)) expect(field.label).not.toBe("");
    // The places to move to: in this lesson, or the end of another lesson.
    expect(bar).toContain("End of lesson 2: Who to ask");
    expect(bar).toContain("After block 1, Text");
  });

  it("opens notes with a labelled box naming the block", () => {
    const html = inBuilder(draft, createElement(NotesFor, { lesson: "lesson-1", block: lesson.blocks[1].key, place: "block 2, Panels", opened: true }));
    expect(labelled(html).map(field => field.label)).toEqual(["New note on block 2, Panels"]);
    expect(buttons(html)).toEqual(["Notes for authors (1 open): block 2, Panels", "Resolve: note on block 2, Panels", "Remove: note on block 2, Panels", "Add the note: block 2, Panels"]);
    expect(words(html)).toContain("Shorten the panels.");
    expect(words(html)).toContain("never reach learners");
  });
});

describe("paste, find and notes", () => {
  it("offers the kinds of block a paste can make, and says nothing is made until something is pasted", () => {
    const html = inBuilder(course(), createElement(PasteBox, { onChange: nothing }));
    expect(labelled(html).map(field => field.label)).toEqual(["Paste your text here", "Text", "Numbered list", "Panels", "Tabs", "Steps", "Flip cards", "Sorting cards"]);
    expect(html).toContain('role="status"');
    expect(words(html)).toContain("Nothing pasted yet.");
    expect(words(html)).toContain("Pictures are not brought in");
  });

  it("labels the fields of Find and replace and announces the count in a live region", () => {
    const html = inBuilder(course(), createElement(FindView, { onGo: nothing }));
    expect(labelled(html).map(field => field.label)).toEqual(["Find", "Replace with", "Match case", "Whole words"]);
    expect(html).toMatch(/class="cb-status" role="status" aria-live="polite"/);
  });

  it("lists open and resolved notes by lesson and block, each with Go to", () => {
    let draft = course();
    draft = must(draft, { type: "addNotes", notes: [{ lesson: "who-to-ask", note: note("n2", "Check the order.") }] });
    draft = must(draft, { type: "resolveNote", id: "n2", resolved: true });
    const html = inBuilder(draft, createElement(NotesView, { review: false, reviewer: "", status: "", onGo: nothing, onReviewCopy: nothing, onBringIn: nothing }));
    expect(words(html)).toContain("Open notes (1)");
    expect(words(html)).toContain("Resolved notes (1)");
    const names = buttons(html);
    expect(names).toContain("Go to Lesson 1, Lesson 1: block 2, Panels");
    expect(names).toContain("Go to Lesson 2, Who to ask");
    expect(names).toContain("Reopen: note on Lesson 2, Who to ask");
    expect(names).toContain("Download a copy for review");
    expect(words(html)).toContain("Bring in notes from a returned copy");
    expect(words(html)).toContain("never reach learners");
  });

  it("offers the course patterns on Your courses", () => {
    const html = renderToStaticMarkup(createElement(Courses, {
      courses: [], mode: "kept", room: false, onStart: nothing, onOpenFile: nothing, onToolkit: nothing, onOpen: nothing, onDownload: nothing, onCopy: nothing, onVersions: nothing, onDelete: nothing, say: nothing,
    }));
    expect(words(html)).toContain("Start from a pattern (optional)");
    expect(labelled(html).map(field => field.label)).toEqual([
      "Course title", "One blank lesson", "Short course: three lessons", "Practice course: Opening, Worked example, Practice, Apply it at work, Closing",
    ]);
  });
});

describe("a copy for review", () => {
  const draft = { ...open(toolkit), review: { of: "course-original", name: "Sam" } };
  it("shows the outline and every lesson with no field to edit the words", () => {
    const outline = inBuilder(draft, createElement(ReviewOutline, { onOpen: nothing }), true);
    expect(outline).not.toMatch(/<(textarea|select)\b|<input\b|contenteditable/);
    expect(words(outline)).toContain(toolkit.title);
    draft.course.lessons.forEach((lesson, i) => {
      const html = inBuilder(draft, createElement(ReviewLesson, { lesson, number: i + 1, total: draft.course.lessons.length, reviewer: "Sam" }), true);
      expect(html, lesson.title).not.toMatch(/<(textarea|select)\b|<input\b|contenteditable/);
      // Each block can take a note, named by its place.
      expect(buttons(html).filter(name => name.startsWith("Notes for authors"))).toHaveLength(lesson.blocks.length + 1);
    });
  });

  it("refuses a change to the words and takes notes", () => {
    const lesson = draft.course.lessons[0];
    expect(apply(draft, { type: "set", target: { at: "lesson", lesson: lesson.id }, path: ["title"], value: "Changed" }).refused).toMatch(/copy for review/);
    const html = inBuilder(draft, createElement(NotesView, { review: true, reviewer: "Sam", status: "", onGo: nothing, onReviewCopy: nothing, onBringIn: nothing }), true);
    expect(labelled(html).map(field => field.label)).toEqual(["Name shown on your notes (optional)"]);
    expect(buttons(html)).not.toContain("Download a copy for review");
  });
});
