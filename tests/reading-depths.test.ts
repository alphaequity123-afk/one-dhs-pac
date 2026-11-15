import { describe, expect, it } from "vitest";
import { WORKING_MIN_BODY_WORDS, checkBrief, checkDepthDraft, checkWorking } from "../lib/depth/check";
import { assembleWorking, isVerbatim, numberedText, sentencesOf } from "../lib/depth/extract";
import { readingSections, shouldPage } from "../lib/depth/sections";

const opening = "Arrange a qualified interpreter before the meeting. Confirm the language and the dialect with the person. In 2024 the Minnesota Department of Human Services served 1,200 people this way.";
const body = `${opening}\n\n` + Array.from({ length: 40 }, (_, i) => `Step ${i + 1} sends the agenda ahead of time and allows extra time for interpretation.`).join(" ");
const source = { title: "Working with interpreters", body };
const brief = "Arrange a qualified interpreter before the meeting and confirm the language and the dialect with the person. Send the agenda ahead of time and allow extra time for interpretation, so that everyone can follow the discussion and take part in the meeting as it happens.";

describe("the Brief may only restate the full text", () => {
  it("accepts a faithful Brief", () => {
    expect(checkBrief(brief, source)).toEqual({ ok: true, problems: [] });
  });
  it("rejects a number, a name or a quotation that the full text does not contain", () => {
    expect(checkBrief(brief + " This applies to 300 cases.", source).problems.join(" ")).toContain("number 300");
    expect(checkBrief(brief + " The rule comes from Hennepin County.", source).problems.join(" ")).toContain('name "Hennepin"');
    expect(checkBrief(brief + ' Staff said "this never works for anyone here".', source).problems.join(" ")).toContain("quotation");
  });
  it("accepts an acronym spelled out in the full text, and numbers the full text contains", () => {
    expect(checkBrief(brief.replace("Arrange", "In 2024, arrange"), source).problems).toEqual([]);
    expect(checkBrief(brief.replace("the person.", "the person, as MDHS staff do."), source).problems).toEqual([]);
  });
  it("rejects system language, program voice, banned words, office, added conditions and descriptions of the reading", () => {
    for (const [text, problem] of [["Participation is voluntary.", "system language"], ["We arrange this for you.", 'speaks as "we"'], ["Ask the AI for help.", "banned word"],
      ["Ask the appropriate office.", '"office"'], ["Do this unless it is late.", '"unless"'], ["Open the working version for steps.", "describes the reading"], ["This approach ensures access.", "promises an outcome"]] as const) {
      expect(checkBrief(`${brief} ${text}`, source).problems.join(" ")).toContain(problem);
    }
    expect(checkBrief("This lesson covers interpreters and how to arrange one before a meeting with a person who needs language access, and what to confirm with the person about the language and the dialect before the meeting starts.", source).problems.join(" ")).toContain("describes the reading");
  });
});

describe("the Working version is the reading's own sentences", () => {
  const text = "Book a qualified interpreter early. Confirm the dialect with the person.\n\nSteps\n\n- Send the agenda ahead\n- Allow extra time for interpretation\n\nCheck your understanding\n\nThe correct response is to book early.";
  const sentences = sentencesOf(text, p => ["Steps", "Check your understanding"].includes(p));
  it("never offers an exercise answer for selection", () => {
    expect(sentences.filter(s => s.selectable).map(s => s.text)).not.toContain("The correct response is to book early.");
    expect(numberedText(sentences)).toContain("[1] Book a qualified interpreter early.");
  });
  it("keeps the reading's order and wording, list lines on their own lines, and the most important choices within the limit", () => {
    const built = assembleWorking(sentences, [4, 1, 3, 2], 16);
    expect(built.text).toBe("Book a qualified interpreter early.\n\n- Send the agenda ahead\n- Allow extra time for interpretation");
    expect(isVerbatim(built.text, text)).toBe(true);
    expect(isVerbatim("Book a qualified interpreter whenever you can.", text)).toBe(false);
  });
  it("accepts a word-for-word Working version of a sensible length and refuses a rewritten one", () => {
    const working = body.split("\n\n")[1].split(". ").slice(0, 10).join(". ") + ".";
    expect(checkWorking(working, body)).toEqual({ ok: true, problems: [] });
    expect(checkWorking(working.replace("sends the agenda", "always sends the agenda"), body).problems.join(" ")).toContain("word for word");
  });
  it("wants a Brief only for a short reading", () => {
    const short = { title: "Interpreters", body: "Arrange a qualified interpreter before the meeting and confirm the language and the dialect with the person. ".repeat(10) };
    expect(short.body.split(/\s+/).length).toBeLessThan(WORKING_MIN_BODY_WORDS);
    const shortBrief = "Arrange a qualified interpreter before the meeting and confirm the language and the dialect with the person. Arrange it before the meeting every time, and confirm the language and the dialect with the person before the meeting starts.";
    expect(checkDepthDraft({ brief: shortBrief, working: "" }, short).ok).toBe(true);
    expect(checkDepthDraft({ brief: shortBrief, working: "Arrange a qualified interpreter before the meeting and confirm the language and the dialect with the person." }, short).problems.join(" ")).toContain("working must be empty");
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

describe("a reading imported as one run of text", () => {
  const run = Array.from({ length: 120 }, (_, i) => `Sentence number ${i + 1} explains one part of the community brief in plain words.`).join(" ");
  it("is broken into paragraphs and numbered pages without losing a word", () => {
    const sections = readingSections([run], () => false);
    expect(sections.length).toBeGreaterThan(3);
    expect(sections[0].heading).toBe("Part 1");
    expect(sections.every(s => s.paragraphs.every(p => p.split(/(?<=\.)\s+/).length <= 5))).toBe(true);
    expect(sections.flatMap(s => s.paragraphs).join(" ")).toBe(run);
    expect(shouldPage(sections)).toBe(true);
  });
});
