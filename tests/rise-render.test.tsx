import { readFileSync, readdirSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RiseCourseOverview, RiseLessonView } from "../components/rise/rise-course";
import { Rich } from "../components/rise/rich";
import { withoutGates } from "../lib/rise/from-pack";
import { blockStrings } from "../lib/rise/text";
import { htmlToText } from "../lib/rise/html";
import type { RiseCourseFile, RiseNavCourse } from "../lib/rise/page";

const load = (id: string) => JSON.parse(readFileSync(`data/rise/${id}.json`, "utf8")) as RiseCourseFile;
const navOf = (file: RiseCourseFile): RiseNavCourse => ({ slug: file.slug ?? file.courseId, title: file.title, href: `/r/${file.slug}`,
  lessons: file.lessons.map(lesson => ({ id: lesson.id, title: lesson.title, href: `/r/${lesson.slug}`, minutes: lesson.minutes, tracked: !!lesson.bodySha256, summary: lesson.summary })) });
const lessonHtml = (file: RiseCourseFile, index: number, format: "interactive" | "reading" = file.format) => renderToStaticMarkup(createElement(RiseLessonView, {
  course: navOf(file), lessonId: file.lessons[index].id, blocks: format === "reading" ? withoutGates(file.lessons[index].blocks) : file.lessons[index].blocks, sources: file.sources, format }));

/** Heading levels in order, after the page's own Heading 1. A level may go deeper by one step at a time only. */
function headingSkips(html: string): string[] {
  const skips: string[] = [];
  let previous = 1;
  for (const match of html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/g)) {
    const level = Number(match[1]);
    if (level > previous + 1) skips.push(`h${previous} then h${level}: ${match[2].replace(/<[^>]+>/g, "").slice(0, 60)}`);
    previous = level;
  }
  return skips;
}
const GLYPHS = /[\u2190-\u21ff\u2300-\u23ff\u25a0-\u25ff\u2600-\u27bf\u2b00-\u2bff\u{1f000}-\u{1faff}]/u;
const words = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, "\"").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ");

const file = load("dc-i2-the-cultural-iceberg");
/** A lesson's own wording. The line a sorting activity shows when it is finished is interface text and appears only then. */
const wording = (lesson: RiseCourseFile["lessons"][number]) => lesson.blocks.flatMap(block => blockStrings(block.kind === "sorting" ? { ...block, done: "" } : block));

describe("Rise lesson, interactive format", () => {
  const html = lessonHtml(file, 0);

  it("is one page of stacked blocks beside a named lesson-list landmark", () => {
    expect(html).toMatch(/<nav class="rise-side" aria-label="Lessons in this course">/);
    expect(html).toMatch(/<nav class="rise-next" aria-label="Previous and next lesson">/);
    expect(html).toContain('class="rise-b"');
    expect(html).toContain("rise-band");
    expect(html).toContain("rise-side");
    expect(html).toMatch(/aria-current="page"/);
    expect((html.match(/aria-current="page"/g) ?? []).length).toBe(1);
    expect(html).toContain("Lesson 1 of 6, about 10 minutes");
    expect(html).toContain("0 of 6 lessons done (0%)");
  });

  it("uses words, not pictures or symbols, for controls and completion", () => {
    expect(html).not.toMatch(/<svg|<img|<canvas|<i class="(?!$)[^"]*icon/);
    const interfaceText = file.lessons[0].blocks.flatMap(blockStrings).reduce((text, value) => text.split(htmlToText(value).replace(/\s+/g, " ")).join(" "), words(html));
    expect(interfaceText).not.toMatch(GLYPHS);
    expect(html).toContain(">Turn over</button>");
    expect(html).toContain(">Continue</button>");
    expect(html).toContain(">Not started</span>");
    expect(html).toContain(">Check answer</button>");
  });

  it("holds back what follows a continue gate without removing it from the page", () => {
    const parts = html.match(/<div class="rise-part[^>]*>/g) ?? [];
    expect(parts).toHaveLength(4);
    expect(parts[0]).not.toContain("rise-closed");
    for (const part of parts.slice(1)) expect(part).toContain('class="rise-part rise-closed"');
    expect(html).toMatch(/<div class="rise-end rise-closed" id="rise-end">/);
    // Closed parts are still in the page (for printing, for use without scripts and for "find in page"), never removed.
    expect(html).not.toMatch(/class="rise-(?:part|end)[^"]*"[^>]*\shidden/);
    expect(html).toContain("Part 1 of 4");
    expect(html).toMatch(/<noscript><style>\.rise-closed\{display:block!important\}/);
    const text = words(html);
    for (const value of wording(file.lessons[0])) expect(text).toContain(htmlToText(value).replace(/\s+/g, " "));
  });

  it("gives checks a fieldset and legend with a polite live region for feedback", () => {
    expect(html).toMatch(/<fieldset><legend class="rise-q">/);
    expect(html).toMatch(/<div class="rise-fb" role="status" aria-live="polite"><\/div>/);
    expect(html).toMatch(/<input type="radio" name="[^"]+"/);
    expect(html).not.toMatch(/correct|score|points/i.test("") ? /$^/ : /data-correct|is-correct/);
  });

  it("builds tabs with roving tabindex and flashcards as pressed buttons with both faces on the page", () => {
    expect(html).toMatch(/role="tablist" aria-label="[^"]+"/);
    const tabs = html.match(/<button type="button" role="tab"[^>]*>/g) ?? [];
    expect(tabs.length).toBeGreaterThan(1);
    expect(tabs.filter(tab => tab.includes('tabindex="0"'))).toHaveLength(html.match(/role="tablist"/g)!.length);
    expect(tabs.filter(tab => tab.includes('aria-selected="true"') && tab.includes('tabindex="0"')).length).toBe(html.match(/role="tablist"/g)!.length);
    expect(html).toMatch(/role="tabpanel" id="[^"]+" aria-labelledby="[^"]+" tabindex="0" class="rise-tabpanel"/);
    const cards = file.lessons[0].blocks.find(block => block.kind === "flashcards");
    if (cards?.kind !== "flashcards") throw new Error("sample lesson needs flashcards");
    expect((html.match(/class="rise-fc-turn" aria-pressed="false"/g) ?? []).length).toBe(cards.cards.length);
    expect(html).toMatch(/<div class="rise-fc-front" id="[^"]+">/);
    expect(html).toMatch(/<div class="rise-fc-back" id="[^"]+">/);
    expect(html).not.toMatch(/rise-fc-back"[^>]*(?:hidden|aria-hidden)/);
  });

  it("uses the browser's own disclosure for accordions", () => {
    expect(html).toMatch(/<div class="rise-card rise-acc"><details><summary>/);
    expect(html).not.toMatch(/rise-pm/);
  });

  it("carries a full written copy of each activity for printing, with both kinds of feedback", () => {
    const check = file.lessons[0].blocks.find(block => block.kind === "check");
    if (check?.kind !== "check") throw new Error("sample lesson needs a check");
    const copies = html.split('<div class="rise-print" aria-hidden="true">').slice(1);
    expect(copies.length).toBeGreaterThanOrEqual(4);
    const printed = words(copies.join(" "));
    expect(printed).toContain(htmlToText(check.right));
    expect(printed).toContain(htmlToText(check.wrong));
    expect(printed).toContain("Answer review");
  });

  it("names the next lesson and offers the way back", () => {
    expect(html).toContain("Next: lesson 2");
    expect(html).toContain(file.lessons[1].title);
    expect(html).toMatch(/<p class="rise-next-count">Lesson 1 of 6<\/p>/);
    const last = lessonHtml(file, 5);
    expect(last).toContain("Previous lesson");
    expect(last).toContain("Back to the course page");
  });
});

describe("Rise lesson, reading format", () => {
  const html = lessonHtml(file, 0, "reading");

  it("stays in the course shell with no gates and nothing to operate", () => {
    expect(html).toMatch(/<nav class="rise-side" aria-label="Lessons in this course">/);
    expect(html).toMatch(/<nav class="rise-next"/);
    expect(html).toContain("Lesson 1 of 6, about 10 minutes, reading");
    expect(html).not.toContain('class="rise-continue"');
    expect(html.match(/<div class="rise-part/g)).toHaveLength(1);
    expect(html).not.toContain('rise-closed"');
    expect(html).not.toContain("rise-print");
    expect(html).not.toMatch(/role="tab"|type="radio"|rise-fc-turn|<form|<button/);
    expect(html.match(/<details/g)).toHaveLength(1);
    expect(html).not.toMatch(/<svg|<img/);
    expect(html).toContain("Answer review");
    const text = words(html);
    for (const value of wording(file.lessons[0])) expect(text).toContain(htmlToText(value).replace(/\s+/g, " "));
  });
});

describe("Rise course cover", () => {
  const html = renderToStaticMarkup(createElement(RiseCourseOverview, { course: navOf(file) }));

  it("lists the lessons with completion in words and one way to start", () => {
    expect(html).toMatch(/<nav aria-label="Lessons in this course"><ol class="rise-lessons">/);
    expect((html.match(/<li>/g) ?? []).length).toBe(6);
    expect((html.match(/>Not started<\/span>/g) ?? []).length).toBe(6);
    expect(html).toMatch(/<a class="rise-pill" href="\/r\/[^"]+">Start course<\/a>/);
    expect(html).toContain("6 lessons, about 55 minutes");
    expect(html).toContain("kept in this browser only");
    expect(html).not.toMatch(/<svg|<img/);
    expect(html).not.toMatch(GLYPHS);
    expect(headingSkips(html)).toEqual([]);
  });

  it("marks a lesson that opens in the reading view and keeps its link to the interactive lesson", () => {
    const nav = navOf(file);
    nav.lessons[1] = { ...nav.lessons[1], tracked: false, interactiveHref: "/courses/x/y" };
    const mixed = renderToStaticMarkup(createElement(RiseCourseOverview, { course: nav }));
    expect(mixed).toContain('data-state="reading">Reading</span>');
    expect(mixed).toContain('<a href="/courses/x/y">Open the interactive lesson</a>');
  });
});

describe("authored text", () => {
  const show = (props: Parameters<typeof Rich>[0]) => renderToStaticMarkup(createElement(Rich, props));

  it("renders only allow-listed elements and never raw HTML", () => {
    expect(show({ html: "<p>One <strong>two</strong></p><script>x()</script><ul><li>three</li></ul>" })).toBe("<p>One <strong>two</strong></p><ul><li>three</li></ul>");
    expect(show({ html: "Loose words &amp; more" })).toBe("<p>Loose words &amp; more</p>");
    expect(show({ html: "<p>x</p>", inline: true })).toBe('<span class="rise-line">x</span>');
  });

  it("links out to sources, links in only to a current page, and leaves other paths as text", () => {
    expect(show({ html: '<a href="https://example.org/a">Out</a>', inline: true })).toBe('<a href="https://example.org/a" rel="noreferrer">Out</a>');
    expect(show({ html: '<a href="/courses/old">In</a>', inline: true, links: { "/courses/old": "/r/new" } })).toBe('<a href="/r/new">In</a>');
    expect(show({ html: '<a href="/courses/old">In</a>', inline: true })).toBe("<span>In (/courses/old)</span>");
  });

  it("places headings inside text one level below the block's own heading", () => {
    expect(show({ html: "<h3>A</h3><h4>B</h4>", level: 3 })).toBe("<h3>A</h3><h4>B</h4>");
    expect(show({ html: "<h4>A</h4><h6>B</h6>", level: 2 })).toBe("<h2>A</h2><h3>B</h3>");
  });
});

describe("every lesson offered in the Rise view", () => {
  it("renders in both formats with heading levels that never skip and no pictures", () => {
    let lessons = 0;
    const problems: string[] = [];
    for (const name of readdirSync("data/rise")) {
      if (name.startsWith("_")) continue;
      const course = load(name.replace(/\.json$/, ""));
      course.lessons.forEach((lesson, index) => {
        if (!lesson.bodySha256) return;
        lessons++;
        for (const format of ["interactive", "reading"] as const) {
          const html = lessonHtml(course, index, format);
          const skips = headingSkips(html);
          if (skips.length) problems.push(`${course.courseId}/${lesson.id} (${format}): ${skips[0]}`);
          if (/<svg|<img/.test(html)) problems.push(`${course.courseId}/${lesson.id} (${format}): picture`);
        }
      });
    }
    expect(problems.slice(0, 10)).toEqual([]);
    expect(lessons).toBeGreaterThan(2000);
  }, 300000);
});
