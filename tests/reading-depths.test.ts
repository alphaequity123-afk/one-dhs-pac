import { describe, expect, it } from "vitest";
import { WORKING_MIN_BODY_WORDS, checkDepthDraft } from "../lib/depth/check";
import { readingSections, shouldPage } from "../lib/depth/sections";

const body = (extra = "") => `Arrange a qualified interpreter before the meeting. Confirm the language and the dialect with the person. In 2024 the Minnesota Department of Human Services served 1,200 people this way. ${extra} ` + "Send the agenda ahead of time and allow extra time for interpretation. ".repeat(60);
const brief = "Arrange a qualified interpreter before the meeting and confirm the language and dialect with the person. Send the agenda ahead of time and allow extra time for interpretation.";
const working = "Confirm the language and the dialect with the person first. " + "Send the agenda ahead of time and allow extra time for interpretation. ".repeat(8);

describe("shorter versions may only restate the full text", () => {
  it("accepts a faithful Brief and Working version", () => {
    expect(checkDepthDraft({ brief, working }, { title: "Working with interpreters", body: body() })).toEqual({ ok: true, problems: [] });
  });
  it("rejects a number, a name or a quotation that the full text does not contain", () => {
    const source = { title: "Working with interpreters", body: body() };
    expect(checkDepthDraft({ brief: brief + " This applies to 300 cases.", working }, source).problems.join(" ")).toContain("number 300");
    expect(checkDepthDraft({ brief: brief + " The rule comes from Hennepin County.", working }, source).problems.join(" ")).toContain('name "Hennepin"');
    expect(checkDepthDraft({ brief: brief + ' Staff said "this never works for anyone here".', working }, source).problems.join(" ")).toContain("quotation");
  });
  it("accepts numbers and names the full text does contain, and list numbering", () => {
    const source = { title: "Working with interpreters", body: body() };
    const steps = "1. Confirm the language and the dialect with the person. 2. Send the agenda ahead of time. " + "Allow extra time for interpretation. ".repeat(14) + "In 2024 the Minnesota Department of Human Services served 1,200 people this way.";
    expect(checkDepthDraft({ brief, working: steps }, source).problems).toEqual([]);
  });
  it("rejects system language, program voice, banned words, markup and a description of the reading", () => {
    const source = { title: "Working with interpreters", body: body() };
    for (const [text, problem] of [["Participation is voluntary.", "system language"], ["We arrange this for you.", 'speaks as "we"'], ["Ask the AI for help.", "banned word"], ["**Arrange** early.", "markup"]] as const) {
      expect(checkDepthDraft({ brief: `${brief} ${text}`, working }, source).problems.join(" ")).toContain(problem);
    }
    expect(checkDepthDraft({ brief: "This lesson covers interpreters and how to arrange one before a meeting with a person who needs language access today.", working }, source).problems.join(" ")).toContain("opens by describing");
  });
  it("wants a Brief only for a short reading", () => {
    const short = { title: "Interpreters", body: "Arrange a qualified interpreter before the meeting. ".repeat(30) };
    expect(short.body.split(/\s+/).length).toBeLessThan(WORKING_MIN_BODY_WORDS);
    expect(checkDepthDraft({ brief: "Arrange a qualified interpreter before the meeting, every time, and confirm the arrangement with the person before the meeting starts.", working: "" }, short).ok).toBe(true);
    expect(checkDepthDraft({ brief: "Arrange a qualified interpreter before the meeting, every time, and confirm the arrangement with the person before the meeting starts.", working }, short).problems.join(" ")).toContain("working must be empty");
  });
});

describe("a long reading opens one section at a time", () => {
  const labels = new Set(["Key points", "Practice and reflection", "Sources"]);
  const paragraphs = ["Opening paragraph.", "Key points", "First point. ".repeat(160), "Practice and reflection", "Try this. ".repeat(160), "Sources", "A source."];
  it("splits at the labeled headings and keeps every paragraph in order", () => {
    const sections = readingSections(paragraphs, p => labels.has(p));
    expect(sections.map(s => s.heading)).toEqual([null, "Key points", "Practice and reflection", "Sources"]);
    expect(sections.flatMap(s => s.paragraphs)).toEqual(paragraphs.filter(p => !labels.has(p)));
    expect(shouldPage(sections)).toBe(true);
  });
  it("shows a short or unsectioned reading whole", () => {
    expect(shouldPage(readingSections(["One paragraph.", "Another paragraph."], () => false))).toBe(false);
    expect(shouldPage(readingSections(["Key points", "Short.", "Sources", "A source."], p => labels.has(p)))).toBe(false);
  });
});
