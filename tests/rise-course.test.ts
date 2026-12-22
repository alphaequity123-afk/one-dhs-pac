import { existsSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/learn/equity-toolkit/route";
import { riseCourse, type RiseBlock } from "@/lib/courses/rise";
import { carriesOwnerName } from "@/lib/owner-name";
import { namesWorkingGroup } from "@/lib/kb/working-group-wording";
import { mp3Seconds } from "./helpers/mp3";
import { loadRisePlayer } from "./helpers/rise-player";

/**
 * One DSD serves the Equity Analysis Toolkit course as it was made in Articulate Rise 360 (owner, 2026-12-22: "the
 * same course, the look and everything", beside the analysis tool). The Rise course's own text export is kept beside
 * the copy (data/courses/equity-analysis-toolkit-rise-export.txt) so these checks compare the two block for block.
 * One DHS keeps the player's own course, unchanged.
 */
afterEach(() => vi.unstubAllEnvs());

const json = readFileSync("data/courses/equity-analysis-toolkit-rise.json", "utf8");
const course = riseCourse.parse(JSON.parse(json));
const script = readFileSync("browser/equity-toolkit-player/rise.ts", "utf8");
const look = readFileSync("public/equity-toolkit-player/rise.css", "utf8");

/** The Rise export: "=== LESSON n : title", then "  -- block n  type", then "    [field] value" lines. */
type ExportBlock = { type: string; fields: Array<[string, string]> };
const exported = (() => {
  const lessons: Array<{ title: string; blocks: ExportBlock[] }> = [];
  let description = "";
  for (const line of readFileSync("data/courses/equity-analysis-toolkit-rise-export.txt", "utf8").split("\n")) {
    const lesson = /^=== LESSON \d+ : (.*)$/.exec(line);
    const block = /^ {2}-- block \d+ {2}(.*)$/.exec(line);
    const field = /^ {4}\[(\S+)\] (.*)$/.exec(line);
    if (lesson) lessons.push({ title: lesson[1], blocks: [] });
    else if (block) lessons.at(-1)!.blocks.push({ type: block[1], fields: [] });
    else if (field && field[1] === "course.description") description = field[2];
    else if (field) lessons.at(-1)!.blocks.at(-1)!.fields.push([field[1], field[2]]);
  }
  return { description, lessons };
})();

/** Each Rise block type and the kind that reproduces it. */
const KIND: Record<string, RiseBlock["kind"]> = {
  "multimedia/audio": "audio",
  "text/heading paragraph": "heading",
  "text/paragraph": "paragraph",
  "image/full": "image",
  "list/numbered": "numbered",
  "impact/b": "impact",
  "interactive/accordion": "accordion",
  "interactive/tabs": "tabs",
  "flashcard/flashcard": "flashcards",
  "interactive-fullscreen/process": "process",
  "knowledgeCheck/multiple choice": "check",
  "interactive-fullscreen/sorting": "sorting",
  "continue/continue": "continue",
  "multimedia/attachment": "attachment",
};

/** Words a reader sees in the copy, without the bold marks and with each link as its text. */
const plain = (value: unknown): string =>
  JSON.stringify(value).replace(/\\"/g, '"').replace(/\*\*/g, "").replace(/\[([^\][]+)\]\(https:\/\/[^)\s]+\)/g, "$1");

/**
 * The fields of the export that hold words a reader sees. The recordings' transcripts are left out on purpose: Rise
 * made its own from the sound, and the copy keeps the narration scripts the recordings were read from.
 */
const READ = /^(?:items\[\d+\]\.)?(?:title|paragraph|description|heading|caption|answers\[\d+\]\.(?:title|feedback)|(?:front|back)\.description|media\.image\.alt|feedbackCorrect|feedbackIncorrect)$/;
/**
 * Two Rise typing slips, corrected in the copy, and one place where the export runs the end of a list into the next
 * paragraph. The owner's wording also differs from the export in one way: the team example's "division director" is a
 * "manager" (2026-12-22; first "senior manager", then simply "manager").
 */
const corrected = (t: string) =>
  t.replace(/division director/g, "manager").replace(/Division director/g, "Manager").replace("ScExampleenario: ", "Example: ").replace("scexampleenario-based", "example-based").replace("as a resultFor each", "as a result / For each");

describe("One DSD's Rise copy of the Equity Analysis Toolkit course", () => {
  it("has the fourteen lessons of the Rise course, with the same titles in the same order", () => {
    expect(course.lessons).toHaveLength(14);
    expect(exported.lessons).toHaveLength(14);
    expect(course.lessons.map(l => l.title)).toEqual(exported.lessons.map(l => l.title));
    expect(course.title).toBe("DHS Equity Analysis Toolkit");
    expect(course.description).toBe(exported.description);
  });

  it("has every Rise block, of the same kind and in the same place", () => {
    for (const [n, lesson] of course.lessons.entries()) {
      const rise = exported.lessons[n].blocks.map(b => KIND[b.type] ?? `unknown Rise block ${b.type}`);
      expect(lesson.blocks.map(b => b.kind), lesson.title).toEqual(rise);
    }
    const count = (kind: string) => course.lessons.flatMap(l => l.blocks).filter(b => b.kind === kind).length;
    expect(Object.fromEntries(Object.values(KIND).map(k => [k, count(k)]))).toEqual({
      audio: 15, heading: 70, paragraph: 56, image: 13, numbered: 14, impact: 26, accordion: 30, tabs: 3,
      flashcards: 12, process: 5, check: 21, sorting: 10, continue: 1, attachment: 2,
    });
  });

  it("keeps every word of each Rise block", () => {
    const missing: string[] = [];
    for (const [n, lesson] of course.lessons.entries()) {
      for (const [b, block] of exported.lessons[n].blocks.entries()) {
        const copy = plain(lesson.blocks[b]);
        for (const [field, value] of block.fields) {
          if (!READ.test(field)) continue;
          // In the export "/" starts a paragraph and "*" a list item; an empty paragraph is dropped.
          for (const part of corrected(value).split(/(?<=^|\s)[/*](?=\s|$)/).map(p => p.trim()).filter(Boolean)) {
            if (!copy.includes(part)) missing.push(`lesson ${n + 1} block ${b + 1} ${field}: ${part.slice(0, 80)}`);
          }
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it("marks one right answer in each question, with Rise's feedback for every answer", () => {
    const checks = course.lessons.flatMap(l => l.blocks.flatMap(b => b.kind === "check" ? [b] : []));
    expect(checks).toHaveLength(21);
    for (const check of checks) {
      expect(check.options.filter(o => o.correct), check.question).toHaveLength(1);
      expect(check.options.every(o => o.feedback) || Boolean(check.right && check.wrong), check.question).toBe(true);
    }
  });

  it("marks as right the answer Rise's own feedback calls right", () => {
    // The export has no "correct" field; Rise's feedback for each answer says it instead ("This is correct.",
    // "Right.", "Yes.", "This is incorrect."). The marked answer never has feedback that rejects it, and an answer
    // whose feedback accepts it is the marked one.
    const accepts = /^(?:This is correct|Correct|Right|Yes|Exactly)\b/;
    const rejects = /^(?:This is incorrect|Incorrect)\b/;
    let accepted = 0;
    for (const check of course.lessons.flatMap(l => l.blocks.flatMap(b => b.kind === "check" ? [b] : []))) {
      for (const option of check.options) {
        if (option.correct) expect(option.feedback ?? "", check.question).not.toMatch(rejects);
        if (accepts.test(option.feedback ?? "")) {
          accepted++;
          expect(option.correct, `${check.question} / ${option.text}`).toBe(true);
        }
      }
    }
    expect(accepted).toBeGreaterThan(10);
  });

  it("puts each sorting card in a pile that exists, and completes the two cards Rise cut short", () => {
    const sorts = course.lessons.flatMap(l => l.blocks.flatMap(b => b.kind === "sorting" ? [b] : []));
    expect(sorts).toHaveLength(10);
    for (const sort of sorts) {
      for (const card of sort.cards) expect(sort.piles[card.pile], card.text).toBeDefined();
      for (const pile of sort.piles.keys()) expect(sort.cards.some(c => c.pile === pile), sort.piles[pile]).toBe(true);
    }
    const lesson12 = plain(course.lessons[11]);
    expect(lesson12).toContain("Named roles with dates for reviewing effects and results, a report back to the people who took part, and the open issues listed.");
    expect(lesson12).toContain("Assigning a specific staff member to report back to the lobby sessions in January.");
  });

  it("names, orders and answers each sorting activity exactly as the Rise course file has it", () => {
    // Rise's text export lists only the cards of a sorting activity. The piles, their order and the pile each card
    // belongs in come from the published Rise course's own data (its course file), read for each of the 10 activities.
    const RISE_FILE: Record<number, { piles: string[]; answers: number[] }> = {
      2: { piles: ["The slogan", "The blended number", "Monitor later"], answers: [0, 1, 2, 0, 2, 1] },
      3: { piles: ["Strong preparation", "Shows a gap"], answers: [0, 0, 0, 1, 1] },
      4: { piles: ["Community result", "Organizational outcome", "A miss"], answers: [0, 1, 2, 0, 1] },
      6: { piles: ["Authentic engagement", "Compliance-only approach"], answers: [0, 1, 0, 1, 0] },
      7: { piles: ["Real change", "Promise to monitor", "Burden"], answers: [0, 1, 2, 1, 1] },
      8: { piles: ["Specific to this work", "Could fit any project"], answers: [0, 0, 1, 1] },
      9: { piles: ["Not a real plan", "Real plan"], answers: [0, 1, 0, 1, 0] },
      10: { piles: ["Real alignment", "Compliance only"], answers: [0, 1, 0, 1, 0] },
      12: { piles: ["Real accountability", "Vague promise"], answers: [0, 1, 1, 0, 0] },
      13: { piles: ["Strong conclusion", "Weak conclusion"], answers: [0, 0, 0, 1, 1] },
    };
    let checked = 0;
    for (const [n, lesson] of course.lessons.entries()) {
      for (const block of lesson.blocks) {
        if (block.kind !== "sorting") continue;
        checked++;
        const rise = RISE_FILE[n + 1];
        expect(rise, lesson.title).toBeDefined();
        expect(block.piles, lesson.title).toEqual(rise.piles);
        expect(block.cards.map(c => c.pile), lesson.title).toEqual(rise.answers);
      }
    }
    expect(checked).toBe(10);
    // Lesson 13's paragraph lists the statements under "Strong conclusion:" and "Weak conclusion:".
    const lesson13 = course.lessons[12].blocks.find(b => b.kind === "sorting");
    const paragraph = exported.lessons[12].blocks[16].fields.find(([field]) => field === "items[0].paragraph")![1];
    const [, strong, weak] = paragraph.split(/\* (?:Strong|Weak) conclusion: /);
    expect(lesson13?.kind).toBe("sorting");
    if (lesson13?.kind === "sorting") {
      expect(lesson13.piles).toEqual(["Strong conclusion", "Weak conclusion"]);
      for (const card of lesson13.cards) expect([strong, weak][card.pile], card.text).toContain(card.text);
    }
  });

  it("plays the narration recordings, each with its full transcript and its true length", () => {
    const recordings = course.lessons.flatMap(l => l.blocks.flatMap(b => b.kind === "audio" ? [b.recording] : []));
    expect(recordings).toHaveLength(15);
    for (const [n, lesson] of course.lessons.entries()) {
      const first = lesson.blocks[0];
      expect(first.kind, lesson.title).toBe("audio");
      if (first.kind === "audio") expect(first.recording.src).toBe(`/equity-toolkit-player/audio/lesson-${String(n + 1).padStart(2, "0")}-introduction.mp3`);
    }
    for (const r of recordings) {
      expect(r.transcript.join(" ").split(/\s+/).length, r.src).toBeGreaterThan(70);
      expect(Math.abs(r.seconds - Math.round(mp3Seconds(`public${r.src}`))), r.src).toBeLessThanOrEqual(1);
    }
    expect(recordings.at(-1)!.src).toBe("/equity-toolkit-player/audio/course-closing.mp3");
  });

  it("uses only pictures and files that are served", () => {
    const photos = [course.cover, ...course.lessons.flatMap(l => l.blocks.flatMap(b => b.kind === "image" ? [b.photo] : []))];
    for (const photo of photos) expect(existsSync(`public${photo.base}-960.webp`), photo.base).toBe(true);
    for (const width of [960, 1600, 2100]) for (const type of ["webp", "avif"]) expect(existsSync(`public${course.cover.base}-${width}.${type}`)).toBe(true);
    for (const file of course.lessons.flatMap(l => l.blocks.flatMap(b => b.kind === "attachment" ? [b] : []))) expect(existsSync(`public${file.href}`), file.href).toBe(true);
  });

  it("locks nothing: no Continue gate, no score, nothing a reader must finish", () => {
    // The Rise course's one Continue button (lesson 14) is kept in the record and drawn as nothing.
    expect(script).toContain("case 'continue':return '';");
    expect(script).not.toMatch(/\bscore\b|\bpassing\b|must complete|required to continue/i);
    // Every lesson opens from the side list and the cover, whatever has been done.
    expect(script).not.toMatch(/disabled[^;]*lesson/i);
  });

  it("accepts only addresses on this site for links, files, photographs and recordings", () => {
    const changed = (change: (copy: ReturnType<typeof JSON.parse>) => void) => {
      const copy = JSON.parse(json);
      change(copy);
      return riseCourse.safeParse(copy).success;
    };
    const attachment = (copy: ReturnType<typeof JSON.parse>) => copy.lessons[13].blocks.find((b: { kind: string }) => b.kind === "attachment");
    expect(changed(() => {})).toBe(true);
    expect(changed(copy => { copy.lessons[0].atWork.also = [{ label: "Program model", href: "/program/model" }]; })).toBe(true);
    // An address that starts with // opens another site, even though it looks like one on this site.
    expect(changed(copy => { copy.lessons[0].atWork.also = [{ label: "Program model", href: "//example.org/program/model" }]; })).toBe(false);
    expect(changed(copy => { attachment(copy).href = "//example.org/x.pdf"; })).toBe(false);
    expect(changed(copy => { copy.cover.base = "//example.org/cover"; })).toBe(false);
    expect(changed(copy => { copy.lessons[0].blocks[0].recording.src = "//example.org/welcome.mp3"; })).toBe(false);
    expect(changed(copy => { attachment(copy).href = "https://example.org/x.pdf"; })).toBe(false);
  });

  it("links each lesson to the step of the analysis tool it teaches", () => {
    expect(script).toContain('href="#analysis-${l.atWork.toolStep}"');
    const steps = course.lessons.filter(l => /^Step \d:/.test(l.title));
    expect(steps).toHaveLength(6);
    for (const lesson of steps) expect(lesson.atWork.toolStep, lesson.title).toBe(Number(lesson.title[5]));
  });

  it("uses none of the retired words and names no one", () => {
    for (const [name, source] of [["course", json], ["rise.ts", script], ["rise.css", look]] as const) {
      expect(source, name).not.toMatch(/equity directors?\b/i);
      // Owner, 2026-12-22: the team example's senior leader is a "manager", never a "division director".
      expect(source, name).not.toMatch(/division directors?\b/i);
      // Owner, later the same day: just "manager"; "senior manager" is retired from this course too.
      expect(source, name).not.toMatch(/senior managers?\b/i);
      expect(source, name).not.toMatch(/Equity and Inclusion Operations Consultant/i);
      expect(source, name).not.toMatch(/scenarios?\b|fictional|\bpilot|digital twin/i);
      // No line about systems, signing in or being tracked. (The course itself speaks of protecting people's privacy
      // in small-number data, which stays.)
      expect(source, name).not.toMatch(/\bIT\b/);
      expect(source, name).not.toMatch(/\bsign(?:ed)?[- ]in\b|\b(?:not|never|is|are|be) tracked\b|\bsystem\b/i);
      expect(carriesOwnerName(source), name).toBe(false);
      expect(namesWorkingGroup(source), name).toBe(false);
      expect(source, name).not.toMatch(/[\u2190-\u21ff\u2300-\u23ff\u25a0-\u27bf\u2900-\u297f\u2b00-\u2bff\u{1f000}-\u{1faff}]|<svg/u);
    }
    // The narration is the program owner's voice; no line names whoever reads it.
    expect(json).not.toMatch(/narrat(?:ed|or) by|read by|voice of/i);
  });
});

describe("what a reader sees in each Rise block, as rise.ts draws it", () => {
  const rise = loadRisePlayer(course);
  const drawn = course.lessons.map((lesson, n) =>
    lesson.blocks.map((block, b) => String(rise.riseBlock(block, `rz-${n + 1}-${b + 1}`, lesson))));

  /** Words a reader never sees as typed: bold marks, and a link shown as its text. */
  const unmarked = (t: string) => t.replace(/\*\*/g, "").replace(/\[([^\][]+)\]\(https:\/\/[^)\s]+\)/g, "$1");
  const decode = (t: string) =>
    t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  const encode = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  type Line = { text: string; from: "page" | "alt" | "feedback" | "card" };
  /**
   * What a reader can read in a block's HTML, line by line, in the order of the page: its text, the description of
   * each picture, and the words a press brings up (an answer's feedback, each sorting card). Words hidden from the eye
   * and the recording speeds are left out.
   */
  function readable(html: string): Line[] {
    const lines: string[] = [];
    const source: Line["from"][] = [];
    const add = (text: string, from: Line["from"]) => {
      for (const line of decode(text).split("\n")) {
        const clean = line.replace(/\s+/g, " ").trim();
        if (clean) { lines.push(clean); source.push(from); }
      }
    };
    const cleaned = html
      .replace(/<span class="rz-hidden">[^<]*<\/span>/g, "")
      .replace(/<select[\s\S]*?<\/select>/g, "")
      .replace(/<\/?(?:a|strong)\b[^>]*>/g, "");
    for (const part of cleaned.split(/(<[^>]+>)/)) {
      if (!part.startsWith("<")) { add(part, "page"); continue; }
      for (const [, name, value] of part.matchAll(/([\w-]+)="([^"]*)"/g)) {
        if (name === "alt") add(value, "alt");
        if (name === "data-feedback" || name === "data-right" || name === "data-wrong") add(unmarked(value), "feedback");
        if (name === "data-cards") for (const card of JSON.parse(decode(value)) as { text: string }[]) add(encode(unmarked(card.text)), "card");
      }
    }
    return lines.map((text, k) => ({ text, from: source[k] }));
  }

  /** The export's words for one block, in the order the copy draws them, each paragraph or list item on its own. */
  function riseWords(block: ExportBlock) {
    const at = (field: string) => Number(/^items\[(\d+)\]/.exec(field)?.[1] ?? 0);
    let fields = block.fields.filter(([field]) => READ.test(field));
    // Flip cards: front, then back. Tabs: every title, then every panel. Step by step: the summary (Rise's second
    // item) comes last. Questions: the feedback for right and wrong comes with the form, before the question.
    if (block.type === "flashcard/flashcard") fields = fields.sort((x, y) => at(x[0]) - at(y[0]) || (x[0].includes("front") ? -1 : 1));
    if (block.type === "interactive/tabs") fields = [...fields.filter(([f]) => f.endsWith("title")), ...fields.filter(([f]) => !f.endsWith("title"))];
    if (block.type === "interactive-fullscreen/process") fields = [...fields.filter(([f]) => at(f) !== 1), ...fields.filter(([f]) => at(f) === 1)];
    const general = (f: string) => /feedback(?:Correct|Incorrect)$/.test(f);
    if (block.type === "knowledgeCheck/multiple choice") fields = [...fields.filter(([f]) => general(f)), ...fields.filter(([f]) => !general(f))];
    return fields.flatMap(([field, value]) =>
      corrected(value).split(/(?<=^|\s)[/*](?=\s|$)/).map(p => p.replace(/\s+/g, " ").trim()).filter(Boolean).map(text => ({ field, text: COMPLETED[text] ?? text })));
  }
  /** The two sorting cards in lesson 12 that Rise cut off mid-sentence, as the copy completes them. */
  const COMPLETED: Record<string, string> = {
    "Named roles with dates for reviewing effects and results, a report back to the":
      "Named roles with dates for reviewing effects and results, a report back to the people who took part, and the open issues listed.",
    "Assigning a specific staff member to report back to the lobby sessions in":
      "Assigning a specific staff member to report back to the lobby sessions in January.",
  };

  /** The copy's own words around Rise's: the player's controls and labels, which Rise draws as icons or not at all. */
  const PLAYER = /^(?:Listen|Play|Speed|Read the transcript|Turn card|Previous|Next|Start|Submit|Intro|Summary|Step \d+|\d+|Download|(?:Word document|PDF), \d+ pages?|Choose the pile this card belongs in\.|Every card is sorted\.|Start again|\d+:\d\d \/ \d+:\d\d|\d+ seconds?|\d+ minutes?(?: \d+ seconds?)?)$/;

  it("draws every word of the Rise export, in its block, in Rise's order, each once", () => {
    const problems: string[] = [];
    for (const [n, lesson] of course.lessons.entries()) {
      for (const [b, block] of exported.lessons[n].blocks.entries()) {
        const where = `lesson ${n + 1} block ${b + 1}`;
        if (block.type === "continue/continue") {
          // Rise's one Continue button (lesson 14) hid the rest of the lesson; the owner asked that nothing wait for it.
          expect(drawn[n][b], where).toBe("");
          continue;
        }
        let lines = readable(drawn[n][b]);
        if (block.type === "knowledgeCheck/multiple choice") {
          // Each answer's feedback sits on its button, just before the answer's words: read it after them.
          const ordered: Line[] = [];
          let held: Line | null = null;
          for (const line of lines) {
            if (line.from === "feedback" && ordered.some(l => l.from === "page")) { held = line; continue; }
            ordered.push(line);
            if (held && line.from === "page") { ordered.push(held); held = null; }
          }
          lines = ordered;
        }
        const texts = lines.map(l => l.text);
        const words = riseWords(block);
        let cursor = 0;
        for (const { field, text } of words) {
          const found = texts.indexOf(text, cursor);
          if (found < 0) problems.push(`${where} ${field}: ${texts.includes(text) ? "out of order" : "not drawn"}: ${text.slice(0, 90)}`);
          else cursor = found + 1;
          const times = texts.filter(t => t === text).length, expected = words.filter(w => w.text === text).length;
          if (times > expected) problems.push(`${where} ${field}: drawn ${times} times: ${text.slice(0, 90)}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it("shows Rise's caption alone over a captioned recording, with no second title or length beside it", () => {
    let captions = 0;
    for (const [n, lesson] of course.lessons.entries()) {
      for (const [b, block] of lesson.blocks.entries()) {
        if (block.kind !== "audio") continue;
        const html = drawn[n][b];
        if (!block.caption) {
          expect(html, `lesson ${n + 1} block ${b + 1}`).not.toContain("rz-captioned");
          continue;
        }
        captions++;
        // Lesson 1: "Welcome to the course. Press play to listen, about 42 seconds." Rise shows only this line; the
        // player's own heading ("Welcome to the course", "43 seconds") stays for screen readers, hidden from the eye.
        expect(html).toMatch(/^<div class="rz-captioned"><div class="rec" role="group" aria-labelledby="rec-[\w-]+"/);
        expect(html).toMatch(/<div class="rec-head">[\s\S]*?<span class="rec-length">43 seconds<\/span><\/div>/);
        expect(html.split(block.caption)).toHaveLength(2);
      }
    }
    expect(captions).toBe(1);
    expect(look).toMatch(/html\.rise \.rz-captioned \.rec-head \{[^}]*position: absolute;[^}]*clip-path: inset\(50%\)/);
  });

  it("turns flip cards with a button whose name stays the same, on cards that grow with their words", () => {
    const cards = course.lessons.flatMap((lesson, n) => lesson.blocks.flatMap((block, b) => block.kind === "flashcards" ? [drawn[n][b]] : []));
    expect(cards).toHaveLength(12);
    for (const html of cards) {
      // Front, then the button (named "Turn card", described by the front, saying whether the back shows), then the back.
      const each = html.match(/<div class="rz-card">[\s\S]*?<\/div>/g) ?? [];
      expect(each.length).toBeGreaterThan(1);
      for (const card of each) {
        expect(card).toMatch(/^<div class="rz-card"><p class="rz-front" id="([\w-]+-front-\d+)">[^]*<\/p><button class="rz-turn" aria-expanded="false" aria-controls="([\w-]+-back-\d+)" aria-describedby="\1">Turn card<\/button><p class="rz-back" id="\2" hidden>[^]*<\/p><\/div>$/);
      }
    }
    // Turning a card changes what shows and aria-expanded, never the button's words.
    expect(script).not.toMatch(/Turn back|rz-turn['"][^;]*\.textContent=/);
    expect(script).toMatch(/btn\.setAttribute\('aria-expanded',turned\)/);
    // Square, with no fixed height: a card with long words or larger text grows instead of spilling onto the navy.
    const rule = /\n\.rz-card \{([^}]*)\}/.exec(look)?.[1] ?? "";
    expect(rule).toContain("aspect-ratio: 1;");
    expect(rule).toContain("justify-content: safe center;");
    expect(rule).not.toMatch(/(?:^|[ ;])(?:min-)?height:/);
    expect(look).not.toMatch(/\.rz-card\b[^{]*\{[^}]*(?:^|[ ;])(?:min-)?height:/m);
    // The card centres its words (align-items: center), which sizes each to its longest word: with text made larger on
    // its own (200%), "Professional's" was wider than the card and stuck out of it. Capped at the card's width, a word
    // too long for it breaks inside it (overflow-wrap). Titles are not hyphenated ("perspec- tives").
    expect(rule).toContain("align-items: center;");
    expect(rule).toContain("overflow-wrap: break-word;");
    expect(look).toMatch(/\n\.rz-card > \* \{ max-width: 100%; \}/);
    expect(look).not.toMatch(/hyphens:\s*auto/);
  });

  it("draws nothing in a Rise block that Rise does not have, apart from the player's own controls", () => {
    const added: string[] = [];
    for (const [n, lesson] of course.lessons.entries()) {
      for (const [b, block] of lesson.blocks.entries()) {
        const rise = riseWords(exported.lessons[n].blocks[b]).map(w => w.text).join("\n");
        // The copy's additions, each checked elsewhere: the narration's title and words (the recordings' test), the
        // sorting piles (named in Rise's words, above) and the name of each file to download, which is Rise's own.
        const own = new Set<string>([
          ...(block.kind === "audio" ? [block.recording.title, ...block.recording.transcript, block.recording.note ?? ""] : []),
          ...(block.kind === "sorting" ? block.piles : []),
          ...(block.kind === "attachment" ? [block.name] : []),
        ].map(t => t.replace(/\s+/g, " ").trim()));
        for (const { text } of readable(drawn[n][b])) {
          if (PLAYER.test(text) || own.has(text) || rise.includes(text)) continue;
          added.push(`lesson ${n + 1} block ${b + 1} (${block.kind}): ${text.slice(0, 90)}`);
        }
        if (block.kind === "attachment") {
          const original = exported.lessons[n].blocks[b].fields.find(([field]) => field.endsWith("attachment.originalUrl"));
          expect(block.name, `lesson ${n + 1} block ${b + 1}`).toBe(original?.[1]);
        }
      }
    }
    expect(added).toEqual([]);
  });
});

describe("sorting: a card goes on a pile by the pile's button or by dragging it there", () => {
  const rise = loadRisePlayer(course);
  type Step = { right: boolean; at: number; done: boolean; said: string; heard: string };
  const step = (cards: unknown, at: number, pile: number) => ({ ...(rise.riseSortStep(cards, at, pile) as Step) });
  const sorts = course.lessons.flatMap((lesson, n) => lesson.blocks.flatMap((block, b) =>
    block.kind === "sorting" ? [{ title: lesson.title, block, html: String(rise.riseBlock(block, `rz-${n + 1}-${b + 1}`, lesson)) }] : []));
  const unmarked = (t: string) => t.replace(/\*\*/g, "").replace(/\[([^\][]+)\]\(https:\/\/[^)\s]+\)/g, "$1");

  it("sorts every card of every activity onto its own pile, and keeps a card put on another pile on top", () => {
    expect(sorts).toHaveLength(10);
    for (const { title, block } of sorts) {
      let at = 0;
      for (const [k, card] of block.cards.entries()) {
        for (const other of block.piles.keys()) {
          if (other === card.pile) continue;
          // The same words for every wrong pile: no pile is named, so no "Not Not a real plan".
          expect(step(block.cards, at, other), title).toEqual({ right: false, at, done: false, said: "This card goes in another pile.", heard: "" });
        }
        const next = step(block.cards, at, card.pile);
        if (k === block.cards.length - 1) expect(next, title).toEqual({ right: true, at: at + 1, done: true, said: "", heard: "" });
        // A screen reader at the pile buttons hears the next card's words, which are already on the screen.
        else expect(next, title).toEqual({ right: true, at: at + 1, done: false, said: "Sorted.", heard: `Card ${k + 2} of ${block.cards.length}: ${unmarked(block.cards[k + 1].text)}` });
        at = next.at;
      }
    }
  });

  it("names each pile's button \"Put in\" and the pile, and keeps the status line in the page", () => {
    for (const { title, block, html } of sorts) {
      for (const [k, pile] of block.piles.entries()) expect(html, title).toContain(`<button data-pile="${k}"><span class="rz-hidden">Put in </span>${pile}</button>`);
      expect(html).toContain('<div class="rz-piles" role="group" aria-label="Piles">');
      expect(html).toContain('<div class="rz-deck"><div class="rz-drag"><p class="rz-count"></p><p class="rz-card-text" tabindex="-1"></p></div>');
      expect(html).toContain('<p class="rz-said" role="status"></p>');
    }
    // A status line hidden with display: none while empty is not in the accessibility tree, and the message that
    // fills it is often not read out. The question's status line is kept the same way.
    expect(look).not.toMatch(/\.rz-(?:said|choose)[^{]*\{[^}]*display:\s*none/);
    expect(look).toMatch(/\.rz-drag \{[^}]*touch-action: none;/);
    // The slide back is motion, so it is only for people who have not asked for less.
    const transitions = look.match(/[^{}]*\{[^}]*transition:[^}]*\}/g) ?? [];
    const opening = "@media (prefers-reduced-motion: no-preference) {";
    for (const rule of transitions.filter(r => r.includes("rz-drag"))) {
      const before = look.slice(0, look.indexOf(rule)), start = before.lastIndexOf(opening);
      const between = before.slice(start + opening.length);
      expect(start, rule).toBeGreaterThan(0);
      expect(between.split("{").length, rule).toBe(between.split("}").length);
    }
    expect(transitions.some(r => r.includes(".rz-drag.rz-return"))).toBe(true);
  });

  it("lines up the cards on a pile with both of its edges, under a small gap", () => {
    for (const { title, block, html } of sorts) {
      for (const pile of block.piles) expect(html, title).toContain(`<ul class="rz-pile-cards" aria-label="${pile}"></ul>`);
    }
    // The block lists' indent (padding-left: 32px, margin under) is more specific than any one list's own rule, so every
    // list rise.ts draws with its own look is left out of it by its class. The cards on a pile were pushed 32px in.
    const general = /html\.rise \.rz-block :is\(ul, ol\):not\(([^)]*)\) \{[^}]*padding-left: 32px;/.exec(look)?.[1] ?? "";
    const own = [...new Set([...script.matchAll(/<(?:ul|ol) class="([\w-]+)"/g)].map(m => m[1]))];
    expect(own).toEqual(expect.arrayContaining(["rz-numbered", "rz-cards", "rz-list", "rz-pile-cards"]));
    for (const name of own) expect(general.split(/,\s*/), name).toContain(`.${name}`);
    expect(look).toMatch(/html\.rise \.rz-pile ul \{ list-style: none; margin: 10px 0 0; padding: 0; \}/);
  });

  it("shows no focus mark on the words that take the focus when a card is sorted or the activity starts again", () => {
    // The focus rule at the top draws an outline and a white ring (box-shadow). A rule that takes the outline away from
    // something focused from the page must take the ring away too, or a white frame is left round "Every card is
    // sorted." on the light blue; only a rule with its own :focus-visible look keeps the ring.
    expect(look).toMatch(/html\.rise :focus-visible \{[^}]*box-shadow: 0 0 0 5px #fff;/);
    const hiding = [...look.matchAll(/\n([^{}\n]+):focus \{([^}]*)\}/g)].filter(m => /outline: 0;/.test(m[2]));
    expect(hiding.map(m => m[1])).toEqual(expect.arrayContaining(["html.rise .rz-card-text", "html.rise .rz-sorted p"]));
    for (const [, selector, rule] of hiding) {
      if (look.includes(`${selector}:focus-visible {`)) continue;
      expect(rule, selector).toContain("box-shadow: none;");
    }
    expect(script).toMatch(/const done=\$\('\.rz-sorted',box\);done\.hidden=false;\$\('p',done\)\.focus\(\);/);
    expect(script).toMatch(/riseSortStart\(box\);\$\('\.rz-card-text',box\)\.focus\(\)/);
  });

  it("reads out a status line again when the same words come twice", () => {
    const timers: Array<() => void> = [];
    const player = loadRisePlayer(course, { setTimeout: (run: () => void) => timers.push(run), clearTimeout: () => {} });
    const line = { innerHTML: "", dataset: {} as Record<string, string>, set textContent(value: string) { this.innerHTML = value; } };
    player.riseSay(line, "This card goes in another pile.");
    expect(line.innerHTML).toBe("This card goes in another pile.");
    expect(timers).toHaveLength(0);
    // The same words again: emptied now and filled a moment later, so a screen reader hears them a second time.
    player.riseSay(line, "This card goes in another pile.");
    expect(line.innerHTML).toBe("");
    timers.shift()!();
    expect(line.innerHTML).toBe("This card goes in another pile.");
    player.riseSay(line, "Sorted.", "Card 2 of 5: Review as needed.");
    expect(line.innerHTML).toBe('Sorted.<span class="rz-hidden"> Card 2 of 5: Review as needed.</span>');
  });

  it("finds the pile under the pointer", () => {
    const boxes = [{ left: 0, top: 300, right: 180, bottom: 460 }, { left: 200, top: 300, right: 380, bottom: 460 }];
    expect(rise.risePileAt(boxes, 90, 380)).toBe(0);
    expect(rise.risePileAt(boxes, 380, 460)).toBe(1);
    expect(rise.risePileAt(boxes, 190, 380)).toBe(-1);
    expect(rise.risePileAt(boxes, 90, 120)).toBe(-1);
  });

  /** One sorting activity on a stand-in page: just the parts of the page rise.ts reads and changes. */
  function page(block: (typeof sorts)[number]["block"]) {
    let focused: unknown = null;
    const element = (extra: Record<string, unknown> = {}) => {
      const classes = new Set<string>();
      return {
        hidden: false, disabled: false, innerHTML: "", dataset: {} as Record<string, string>, style: { transform: "" }, items: [] as string[],
        classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c), toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)), contains: (c: string) => classes.has(c) },
        get textContent() { return this.innerHTML; }, set textContent(value: string) { this.innerHTML = value; },
        focus() { focused = this; },
        insertAdjacentHTML(_where: string, html: string) { this.items.push(html); },
        ...extra,
      };
    };
    const captured = new Set<number>();
    const box = element(), deck = element(), said = element(), sorted = element({ hidden: true }), done = element();
    const named: Record<string, ReturnType<typeof element>> = { ".rz-deck": deck, ".rz-said": said, ".rz-sorted": sorted, ".rz-count": element(), ".rz-card-text": element(), p: done };
    const piles = block.piles.map((_, k) => element({ getBoundingClientRect: () => ({ left: k * 200, right: k * 200 + 180, top: 300, bottom: 460, width: 180 }) }));
    const lists = block.piles.map(() => element()), buttons = block.piles.map(() => element());
    // The card is 380 wide at (20, 40) in a window 1000 wide; picked up at (100, 100), it is held 80 from its left.
    // While it slides back to the deck after a missed drop (slide), it is drawn elsewhere, and smaller, until the slide
    // is stopped.
    type Drawn = { left: number; top: number; width: number; height: number };
    let sliding: { drawn: Drawn; transform: string } | null = null;
    const card = element({
      getBoundingClientRect: () => sliding?.drawn ?? ({ left: 20, top: 40, right: 400, bottom: 157, width: 380, height: 117 }),
      getAnimations: () => (sliding ? [{ cancel: () => { sliding = null; } }] : []),
      closest: (selector: string) => (selector === ".rz-drag" ? card : selector === ".rz-sort" ? box : null),
      setPointerCapture: (id: number) => captured.add(id), hasPointerCapture: (id: number) => captured.has(id), releasePointerCapture: (id: number) => captured.delete(id),
    });
    const all: Record<string, unknown[]> = { ".rz-pile": piles, ".rz-pile ul": lists, "[data-pile]": buttons };
    const player = loadRisePlayer(course, {
      $: (selector: string) => named[selector], $$: (selector: string) => all[selector],
      scrollY: 0, innerHeight: 800, scrollBy: () => {}, requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
      document: { documentElement: { clientWidth: 1000 } },
      getComputedStyle: (el: unknown) => ({ transform: el === card && sliding ? sliding.transform : card.style.transform || "none" }),
      setTimeout: (run: () => void) => { run(); return 0; }, clearTimeout: () => {},
    });
    box.dataset.cards = JSON.stringify(block.cards);
    player.riseSortStart(box);
    const pointer = (x: number, y: number) => ({ target: card, isPrimary: true, button: 0, pointerId: 7, clientX: x, clientY: y, preventDefault() {} });
    /** Picks the card up at (100, 100), moves it to (x, y) and lets go there. */
    const drag = (x: number, y: number) => {
      player.riseDragStart(pointer(100, 100));
      player.riseDragMove(pointer(x, y));
      const over = piles.map(p => p.classList.contains("rz-over"));
      const moved = card.style.transform, width = (card.style as Record<string, string>).width;
      const room = (deck.style as Record<string, string>).paddingTop, held = card.classList.contains("rz-dragging");
      player.riseDragEnd(pointer(x, y), true);
      return { over, moved, width, room, held };
    };
    const slide = (drawn: Drawn, transform: string) => { sliding = { drawn, transform }; card.style.transform = ""; };
    return { player, box, deck, said, lists, piles, card, captured, sorted, drag, pointer, slide, sliding: () => sliding !== null, focused: () => focused };
  }

  it("puts a dragged card on the pile it is let go over, with the same words as that pile's button", () => {
    const { block } = sorts.find(s => s.title === "Step 5: Implementation")!;
    expect(block.piles).toEqual(["Not a real plan", "Real plan"]);
    const byDrag = page(block), byButton = page(block);
    // Card 1 ("Actions are listed, but no one is assigned responsibility.") belongs in "Not a real plan" (pile 1).
    const first = byDrag.drag(90, 380);
    // Held, the card is never drawn smaller: it is as wide as the narrowest pile (180 of its 380) and its words keep
    // their size and wrap. The deck keeps the room the card took (117), so nothing under it moves. Over a pile, the card
    // is drawn in that pile's column (its left edge at the pile's, 0 = 20 - 20), so it never covers the ring outside
    // the pile's sides; down, it is held by the point it was picked up by (60 from its top).
    expect(first.held).toBe(true);
    expect(first.width).toBe("180px");
    expect(first.room).toBe("117px");
    expect(first.moved).toBe("translate(-20px,280px)");
    expect(first.over).toEqual([true, false]);
    expect(byDrag.box.dataset.at).toBe("1");
    expect(byDrag.lists[0].items).toEqual(["<li>Actions are listed, but no one is assigned responsibility.</li>"]);
    // Let go, the card is back at rest at its own width, and the deck's room is given back.
    expect(byDrag.card.style.transform).toBe("");
    expect((byDrag.card.style as Record<string, string>).width).toBe("");
    expect((byDrag.deck.style as Record<string, string>).paddingTop).toBe("");
    expect(byDrag.card.classList.contains("rz-dragging")).toBe(false);
    expect(byDrag.card.classList.contains("rz-return")).toBe(false);
    expect(byDrag.piles.some(p => p.classList.contains("rz-over"))).toBe(false);
    expect(byDrag.captured.size).toBe(0);
    byButton.player.riseSortChoose(byButton.box, 0);
    expect(byDrag.said.innerHTML).toBe(byButton.said.innerHTML);
    expect(byDrag.said.innerHTML).toBe('Sorted.<span class="rz-hidden"> Card 2 of 5: Each action has a responsible role and a deadline.</span>');
    // Card 2 belongs in "Real plan": let go over the other pile, it comes back with the button's words.
    byDrag.drag(90, 380);
    byButton.player.riseSortChoose(byButton.box, 0);
    expect(byDrag.box.dataset.at).toBe("1");
    expect(byDrag.said.innerHTML).toBe("This card goes in another pile.");
    expect(byDrag.said.innerHTML).toBe(byButton.said.innerHTML);
    expect(byDrag.card.classList.contains("rz-return")).toBe(true);
    // Away from the piles, the card follows the pointer, held 38 from its left (80 of 380 across, as a share of 180).
    // Pulled past either side of the window, it stops at its edge (0 and 1000), so the page never grows wider: its left
    // edge is 20 + x, its right edge that and 180.
    expect(byDrag.drag(600, 380).moved).toBe("translate(542px,280px)");
    expect(byDrag.drag(1400, 380).moved).toBe("translate(800px,280px)");
    expect(byDrag.drag(-600, 380).moved).toBe("translate(-20px,280px)");
    // Let go over no pile, or barely moved (a press, not a drag): nothing is sorted.
    byDrag.drag(190, 380);
    byDrag.drag(102, 103);
    expect(byDrag.box.dataset.at).toBe("1");
    // Escape while holding the card puts it back.
    byDrag.player.riseDragStart({ target: byDrag.card, isPrimary: true, button: 0, pointerId: 7, clientX: 100, clientY: 100, preventDefault() {} });
    byDrag.player.riseDragMove({ target: byDrag.card, isPrimary: true, button: 0, pointerId: 7, clientX: 90, clientY: 380, preventDefault() {} });
    byDrag.player.riseDragEnd({ key: "Escape" }, false);
    expect(byDrag.box.dataset.at).toBe("1");
    // The rest, dragged onto their own piles, finish the activity. Over each pile the card is in that pile's column:
    // its left edge at the pile's (0 or 200), wherever across the pile the pointer is.
    for (const [k, card] of block.cards.slice(1).entries()) {
      const held = byDrag.drag(card.pile * 200 + (k % 2 ? 170 : 10), 380);
      expect(held.moved).toBe(`translate(${card.pile * 200 - 20}px,280px)`);
      expect(held.over).toEqual(block.piles.map((_, p) => p === card.pile));
    }
    expect(byDrag.sorted.hidden).toBe(false);
    expect(byDrag.lists.map(l => l.items.length)).toEqual([3, 2]);
    expect(byDrag.said.innerHTML).toBe("");
  });

  it("keeps a card picked up again while it slides back under the pointer and inside the window", () => {
    const { block } = sorts.find(s => s.title === "Step 5: Implementation")!;
    const { player, card, pointer, slide, sliding, box } = page(block);
    const style = card.style as Record<string, string>;
    // Card 1 belongs in "Not a real plan"; let go over "Real plan", it slides back to the deck.
    player.riseDragStart(pointer(100, 100));
    player.riseDragMove(pointer(290, 380));
    player.riseDragEnd(pointer(290, 380), true);
    expect(card.classList.contains("rz-return")).toBe(true);
    // A moment later it is on its way: drawn at (120, 240), 100 across and 200 down from where it rests (20, 40).
    // Pressed in its middle, it stays where it is drawn until it moves, and the slide is stopped.
    const midway = "matrix(1, 0, 0, 1, 100, 200)";
    slide({ left: 120, top: 240, width: 380, height: 117 }, midway);
    player.riseDragStart(pointer(310, 298.5));
    expect(sliding()).toBe(false);
    expect(card.classList.contains("rz-return")).toBe(false);
    expect(card.style.transform).toBe(midway);
    // Moved, it is held by the middle of the card at rest (190 of 380 across, 58.5 down), which on the held card, 180
    // wide, is 90 across: that point is under the pointer, 20 + 200 + 90 = 310 across, 40 + 501.5 + 58.5 = 600 down.
    // Measured mid-slide, the card would be held by the wrong point and drawn away from the pointer.
    player.riseDragMove(pointer(310, 600));
    expect(card.style.transform).toBe("translate(200px,501.5px)");
    expect(style.width).toBe("180px");
    // Pulled past the right side, its right edge stops at the window's (1000): 20 + 800 + 180.
    player.riseDragMove(pointer(1400, 600));
    expect(card.style.transform).toBe("translate(800px,501.5px)");
    player.riseDragEnd(pointer(1400, 600), true);
    expect(box.dataset.at).toBe("0");
    // Pressed while sliding back and let go without moving, it goes on back to the deck.
    slide({ left: 120, top: 240, width: 380, height: 117 }, midway);
    player.riseDragStart(pointer(310, 298.5));
    player.riseDragEnd(pointer(310, 298.5), true);
    expect(card.style.transform).toBe("");
    expect(card.classList.contains("rz-return")).toBe(true);
    expect(box.dataset.at).toBe("0");
  });
});

describe("a lesson page and the cover, as rise.ts draws them", () => {
  /** rise.ts on a stand-in page that keeps what setView is given and stands in for one element of each kind asked for. */
  function draw() {
    const seen: { html: string; focused: string; confirmed: number } = { html: "", focused: "", confirmed: 0 };
    const elements: Record<string, Record<string, unknown>> = {};
    const element = (selector: string) => (elements[selector] ??= {
      onclick: null, innerHTML: "", dataset: {}, hidden: false,
      classList: { toggle() {}, add() {}, remove() {}, contains: () => false },
      setAttribute() {}, focus() { seen.focused = selector; },
    });
    const player = loadRisePlayer(course, {
      C: { sources: [] }, activeLesson: 0,
      setView: (_title: string, html: string) => { seen.html = html; },
      persist() {}, wirePlayers() {}, fresh: () => ({ lesson: 1, clip: {}, positions: {}, completed: {}, answers: {}, mode: "full", brief: {}, speed: 1 }),
      confirm: () => { seen.confirmed++; return true; },
      matchMedia: () => ({ matches: false }), $: element, $$: () => [],
    });
    return { player, seen, element };
  }

  it("puts the Lessons button just before the list it shows, and gives the lesson a place to skip to", () => {
    const { player, seen } = draw();
    player.riseLesson(2);
    const button = '<button id="rz-menu" aria-controls="rz-side" aria-expanded="true">Lessons</button>';
    const menu = seen.html.indexOf(button);
    const side = seen.html.indexOf('<aside class="rz-side" id="rz-side"');
    const lesson = seen.html.indexOf('<header class="rz-head" id="rz-lesson" tabindex="-1">');
    expect(menu).toBeGreaterThan(0);
    expect(side).toBeGreaterThan(menu);
    expect(lesson).toBeGreaterThan(side);
    // Nothing that can take the focus comes between the button and the list it opens.
    expect(seen.html.slice(menu + button.length, side)).not.toMatch(/<(?:a|button|input|select|textarea|audio|details)\b|tabindex/);
    // On a wide screen the button sits over the lesson, beside the list or, with the list closed, at the left.
    expect(look).toMatch(/\n\.rz-shell \{[^}]*position: relative;/);
    expect(look).toMatch(/\n\.rz-tools \{[^}]*position: absolute;[^}]*left: calc\(var\(--rz-side\) \+ 12px\);/);
    expect(look).toMatch(/\n\.rz-shell\.closed \.rz-tools \{ left: 12px; \}/);
    expect(look).toMatch(/html\.rise \.rz-head:focus-visible \{[^}]*outline:/);
  });

  it("skips to the lesson itself on One DSD's lessons, and to the main area everywhere else", () => {
    const app = readFileSync("browser/equity-toolkit-player/app.ts", "utf8");
    expect(app).toContain("const skipTarget=(): HTMLElement=>document.getElementById('rz-lesson')??$('#main');");
    expect(app).toMatch(/\.skip'\)!\.onclick=e=>\{e\.preventDefault\(\);const to=skipTarget\(\);to\.focus\(\);to\.scrollIntoView\(\)\}/);
    expect(app).toMatch(/if\(location\.hash==='#main'\)\{[^}]*skipTarget\(\)\.focus\(\);return\}/);
    // A lesson opened (Next lesson, the list of lessons, a reload) puts the focus where the skip link does, so the next
    // Tab reaches the lesson's first control; with the focus on the main area it took 17 Tabs, past every lesson link.
    const route = /^function route\(\)\{[\s\S]*?\n\}\n/m.exec(app)?.[0] ?? "";
    expect(route).toContain("skipTarget().focus({preventScroll:true});");
    expect(route).not.toContain("$('#main').focus(");
    // Opened afresh, the header shows no mark until the focus moves; moved there from the keyboard later, it does.
    const landed = /\nroute\(\);\n(?:\/\/[^\n]*\n)*(if\(window\.RISE_COURSE\)\{const to=skipTarget\(\);to\.classList\.add\('rz-landed'\);to\.addEventListener\('blur',\(\)=>to\.classList\.remove\('rz-landed'\),\{once:true\}\)\})\n/.exec(app)?.[1] ?? "";
    expect(landed).not.toBe("");
    expect(look).toMatch(/html\.rise \.rz-head\.rz-landed:focus-visible \{ outline: 0; \}/);
    // Only One DSD marks the element: on One DHS skipTarget() is #main, and its page stays exactly as it was (no class).
    const mark = (riseCourse: unknown) => {
      const classes: string[] = [];
      const to = { classList: { add: (c: string) => classes.push(c), remove() {} }, addEventListener() {} };
      new Function("window", "skipTarget", landed)({ RISE_COURSE: riseCourse }, () => to);
      return classes;
    };
    expect(mark(undefined)).toEqual([]);
    expect(mark({ lessons: [] })).toEqual(["rz-landed"]);
    // Only the Rise copy draws #rz-lesson; One DHS's player has no element with that id.
    expect(app.match(/rz-lesson/g)).toHaveLength(1);
    expect(readFileSync("public/equity-toolkit-player/index.html", "utf8")).not.toContain("rz-lesson");
    expect(script.match(/id="rz-lesson"/g)).toHaveLength(1);
  });

  it("names the Intro and Summary buttons by their words, and each step's button by its step", () => {
    const { player } = draw();
    for (const [n, lesson] of course.lessons.entries()) {
      for (const [b, block] of lesson.blocks.entries()) {
        if (block.kind !== "process") continue;
        const html = String(player.riseBlock(block, `rz-${n + 1}-${b + 1}`, lesson));
        const dots = html.match(/<button data-go="\d+"[^>]*>[^<]*<\/button>/g)!.filter(d => !d.includes("rz-begin"));
        expect(dots).toHaveLength(block.steps.length + 2);
        expect(dots[0]).toBe('<button data-go="0" aria-current="step">Intro</button>');
        expect(dots.at(-1)).toBe(`<button data-go="${block.steps.length + 1}" >Summary</button>`);
        for (const [k, dot] of dots.slice(1, -1).entries()) {
          expect(dot).toMatch(new RegExp(`^<button data-go="${k + 1}" aria-label="Step ${k + 1} of ${block.steps.length}: [^"]+" >${k + 1}</button>$`));
        }
      }
    }
  });

  it("says where the progress was that it is cleared, and puts the focus there", () => {
    const { player, seen, element } = draw();
    player.riseCover();
    expect(seen.html).toContain('<p class="rz-progress-line" tabindex="-1">0% of the course complete. <button class="rz-reset">Clear my progress</button></p>');
    (element(".rz-reset").onclick as () => void)();
    expect(seen.confirmed).toBe(1);
    expect(seen.html).toContain('<p class="rz-progress-line" tabindex="-1">Your progress is cleared. 0% of the course complete. <button class="rz-reset">Clear my progress</button></p>');
    expect(seen.focused).toBe(".rz-progress-line");
  });

  it("marks the chosen tab, the card showing, the open lesson and the pile under a dragged card in forced colors", () => {
    const forced = /@media \(forced-colors: active\) \{([^@]*)\n\}/.exec(look)?.[1] ?? "";
    for (const selector of ['.rz-tabs [role="tab"][aria-selected="true"]', ".rz-dots button[aria-current]", ".rz-side .rz-list a[aria-current]"]) {
      const at = forced.indexOf(selector);
      expect(at, selector).toBeGreaterThan(-1);
      expect(forced.slice(at).split("}")[0], selector).toContain("outline: 3px solid Highlight;");
    }
    // The pile a card will go on keeps its ring outside it, in the highlight colour (the system's colours would
    // otherwise take the navy away); the card held over it and each pile keep an edge of their own.
    expect(forced).toMatch(/html\.rise \.rz-pile\.rz-over button::after \{ forced-color-adjust: none; border-color: Highlight; \}/);
    expect(forced).toMatch(/html\.rise \.rz-drag \{ outline: 2px solid CanvasText; \}/);
    expect(forced).toMatch(/html\.rise \.rz-pile button \{ border: 2px solid ButtonText; \}/);
  });

  it("keeps the words on a held card full size and rings the pile it will go on, outside its edge", () => {
    // Held, the card is never scaled down (its words would be half size): rise.ts sets its width, not a scale.
    const drag = script.slice(script.indexOf("function riseDragStart"), script.indexOf("function riseDragScroll"));
    expect(drag).not.toMatch(/scale\(/);
    expect(drag).not.toMatch(/transformOrigin/);
    expect(drag).toMatch(/held\.card\.style\.width=`\$\{held\.width\}px`/);
    // The held card is taken out of the deck's flow, but the deck keeps its room, so nothing below it moves.
    expect(riseRule(".rz-deck").position).toBe("relative");
    const held = riseRule(".rz-drag.rz-dragging");
    expect([held.position, held.top, held.left, held["z-index"]]).toEqual(["absolute", "0", "0", "3"]);
    expect(drag).toMatch(/held\.deck\.style\.paddingTop=`\$\{held\.rest\}px`/);
    // Its words keep the size they have on the deck (17 and 14 at the reader's own text size), never under 14.
    expect(riseRule(".rz-card-text")["font-size"]).toBe("1.0625rem");
    expect(riseRule(".rz-count")["font-size"]).toBe("0.875rem");
    expect(Object.keys(held).filter(k => /font|transform|zoom|scale/.test(k))).toEqual([]);
    // The ring: 5px of navy, 12px outside the pile on every side, so the card in the pile's column never covers it.
    const ring = riseRule("html.rise .rz-pile.rz-over button::after");
    expect(ring).toMatchObject({ content: '""', position: "absolute", inset: "-12px", border: "5px solid var(--dhs-navy)", "pointer-events": "none" });
    expect(riseRule("html.rise .rz-pile button").position).toBe("relative");
    // Over a pile, rise.ts draws the card in that pile's column, centred on it.
    expect(script).toMatch(/over>=0\?boxes\[over\]\.left\+\(boxes\[over\]\.width-width\)\/2-left:/);
    // Navy on the light blue round the piles (#d3e5f3) is far above the 3:1 a mark needs (WCAG 1.4.11).
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    expect(look).toContain("--dhs-navy: #003865;");
    expect((lum("#d3e5f3") + 0.05) / (lum("#003865") + 0.05)).toBeGreaterThan(3);
  });
});

/**
 * A CSS length as the browser works it out: px, rem, em (of the root), cqi and vw, inside calc(), min(), max() and
 * clamp(). `root` is the root font size, `container` the width of the lesson (its query container), `viewport` the
 * window's width.
 */
function cssLength(value: string, { root = 16, container = 1160, viewport = 1440 } = {}): number {
  let at = 0;
  const text = value.replace(/\s+/g, " ").trim();
  const space = () => { while (text[at] === " ") at++; };
  const sum = (): number => {
    let total = product();
    for (space(); text[at] === "+" || text[at] === "-"; space()) {
      const sign = text[at++] === "+" ? 1 : -1;
      total += sign * product();
    }
    return total;
  };
  const product = (): number => {
    let total = unit();
    for (space(); text[at] === "*" || text[at] === "/"; space()) {
      const op = text[at++];
      const next = unit();
      total = op === "*" ? total * next : total / next;
    }
    return total;
  };
  const unit = (): number => {
    space();
    const call = /^(calc|min|max|clamp)\(/.exec(text.slice(at));
    if (call) {
      at += call[0].length;
      const args = [sum()];
      for (space(); text[at] === ","; space()) { at++; args.push(sum()); }
      if (text[at++] !== ")") throw new Error(`unclosed ${call[1]}( in ${value}`);
      if (call[1] === "calc") return args[0];
      if (call[1] === "min") return Math.min(...args);
      if (call[1] === "max") return Math.max(...args);
      return Math.max(args[0], Math.min(args[1], args[2]));
    }
    if (text[at] === "(") { at++; const inner = sum(); space(); at++; return inner; }
    const number = /^(-?[\d.]+)(px|rem|em|cqi|vw|%)?/.exec(text.slice(at));
    if (!number) throw new Error(`cannot read ${text.slice(at)} in ${value}`);
    at += number[0].length;
    const n = Number(number[1]);
    return { px: n, rem: n * root, em: n * root, cqi: n * container / 100, vw: n * viewport / 100, "%": n, "": n }[number[2] ?? ""]!;
  };
  const result = sum();
  if (at !== text.length) throw new Error(`cannot read ${text.slice(at)} in ${value}`);
  return result;
}
/** The declarations of the first rule of rise.css with exactly this selector, outside any @media block. */
function riseRule(selector: string) {
  const top = look.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media[^{]*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, "");
  const found = new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{([^}]*)\\}`).exec(top);
  if (!found) throw new Error(`rise.css has no rule for ${selector}`);
  return Object.fromEntries(found[1].split(";").map(d => d.trim()).filter(Boolean).map(d => [d.slice(0, d.indexOf(":")).trim(), d.slice(d.indexOf(":") + 1).trim()]));
}

describe("words that fit the page, at any width and with the reader's own spacing", () => {
  it("fits a long word of a lesson's title on a 320px screen with wider letter and word spacing (WCAG 1.4.12)", () => {
    // At 320px wide with letter spacing 0.12em and word spacing 0.16em, "Implementation" (lesson 9) and
    // "Accountability," (lesson 12) were wider than the 280px column at 32px and ran off the screen. Below 366px the
    // title is a little smaller: 28px at 320px, where both fit. From 366px up it is 32px to 44px, as before.
    const size = riseRule("html.rise .rz-head h1")["font-size"];
    expect(cssLength(size, { container: 320, viewport: 320 })).toBeLessThanOrEqual(28);
    expect(cssLength(size, { container: 320, viewport: 320 })).toBeGreaterThanOrEqual(27);
    expect(cssLength(size, { container: 366, viewport: 366 })).toBeCloseTo(32, 0);
    expect(cssLength(size, { container: 390, viewport: 390 })).toBe(32);
    expect(cssLength(size, { container: 1160, viewport: 1440 })).toBe(44);
    // A word longer than the line anywhere in the course (a title, a pile, a lesson in the list) breaks inside the
    // line, without a hyphen, instead of running out of it.
    expect(riseRule("html.rise :is(.rz-shell, .rz-cover)")["overflow-wrap"]).toBe("break-word");
    expect(look).not.toMatch(/hyphens:\s*auto/);
  });

  it("fits the longest word of a \"Use it on your own work\" title on a 320px screen with wider spacing (WCAG 1.4.12)", () => {
    // At 320px wide with letter spacing 0.12em and word spacing 0.16em, the title of the box at the end of lessons 9 to
    // 12 broke inside a word ("Implementatio / n", "Accountability / , / communicatio / n"): the box kept 30px at each
    // side, which left a 215px line for a word about 230px wide at 24px. On narrow screens the box keeps 20px at its
    // sides, as the accordion and the tabs do, and the word fits. These are the widest words of those titles, measured
    // in a browser in the course's own font, bold, with letter spacing 0.12em, in em; a longer word needs measuring.
    const widest: Record<string, number> = { Implementation: 9.56, communication: 9.29, "Accountability,": 9.19 };
    const words = course.lessons.flatMap(lesson => lesson.atWork.title.split(/\s+/));
    for (const word of words.filter(w => w.length >= 12)) expect(Object.keys(widest), word).toContain(word);
    const at320 = { container: 320, viewport: 320 };
    const column = cssLength(riseRule(".rz-inner").width.replace("var(--rz-column)", riseRule("html.rise")["--rz-column"]).replace("100%", "320px"), at320);
    const narrow = /@media \(max-width: 767px\) \{([^@]*)\n\}/.exec(look)?.[1] ?? "";
    const sides = /\n {2}\.rz-atwork \.rz-inner \{ padding-inline: ([^;]+); \}/.exec(narrow)?.[1] ?? "";
    expect(sides).toBe("20px");
    const line = column - parseFloat(riseRule(".rz-atwork .rz-inner")["border-left"]) - 2 * cssLength(sides, at320);
    const size = cssLength(riseRule("html.rise .rz-atwork h2")["font-size"], at320);
    expect(column).toBe(280);
    expect(size).toBe(24);
    expect(Math.max(...Object.values(widest)) * size).toBeLessThanOrEqual(line);
  });

  it("sizes every word of the course in rem, so it grows with the text size a reader sets in the browser", () => {
    // A reader who sets a larger text size in the browser changes the root size; sizes in px stayed as they were. Every
    // font size in rise.css, plain or inside clamp(), is now in rem: at the usual 16px it is the same number of pixels
    // as before, and at 32px it is larger.
    const sizes = [...look.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/font-size: ([^;]+);/g)].map(m => m[1]);
    expect(sizes.length).toBeGreaterThan(50);
    for (const size of sizes) {
      expect(size).not.toMatch(/\dpx/);
      expect(cssLength(size, { root: 32 }), size).toBeGreaterThan(cssLength(size, { root: 16 }));
    }
    // The widths that hold words grow with them: the reading column (760px at 16px) and the list of lessons (280px at
    // 16px; with larger text it widens, to at most 40% of the window).
    const widths = riseRule("html.rise");
    expect(cssLength(widths["--rz-column"])).toBe(760);
    expect(cssLength(widths["--rz-column"], { root: 32 })).toBe(1520);
    for (const viewport of [961, 1024, 1440]) expect(cssLength(widths["--rz-side"], { viewport })).toBe(280);
    expect(cssLength(widths["--rz-side"], { root: 32, viewport: 1440 })).toBe(560);
    expect(cssLength(widths["--rz-side"], { root: 32, viewport: 1024 })).toBeCloseTo(409.6, 5);
    expect(look).toMatch(/\n\.rz-deck \{ position: relative; width: min\(23\.75rem, 100%\);/);
    expect(look).toMatch(/\n\.rz-piles \{[^}]*minmax\(min\(100%, 11\.25rem\), 1fr\)/);
    expect(look).toMatch(/\n\.rz-cards \{[^}]*minmax\(min\(100%, 13\.75rem\), 1fr\)/);
    // The lesson's title on a 320px screen: 28px at 16px; with text twice as large it is 48px, never smaller than the
    // lesson's text (36px).
    const title = riseRule("html.rise .rz-head h1")["font-size"];
    expect(cssLength(title, { root: 32, container: 320, viewport: 320 })).toBe(48);
  });

  it("gives the player's own parts inside the course the sizes style.css gives them, in rem", () => {
    // The recordings' controls, "Show" and "Hide" and the skip link are sized in px in style.css, which One DHS shares
    // and which stays as it is. rise.css gives them the same sizes in rem inside the course.
    const player = readFileSync("public/equity-toolkit-player/style.css", "utf8");
    const px = (rule: RegExp) => {
      const found = rule.exec(player);
      expect(found, String(rule)).not.toBeNull();
      return Number(found![1]);
    };
    const inCourse = "html.rise :is(.rz-shell, .rz-cover) ";
    const pairs: Array<[RegExp, string]> = [
      [/\nbody\{[^}]*font:400 (\d+)px/, "html.rise .skip"],
      [/\n\.eyebrow\{[^}]*font-size:(\d+)px/, `${inCourse}.eyebrow`],
      [/\n\.rec-title\{[^}]*font-size:(\d+)px/, `${inCourse}.rec-title`],
      [/\n\.rec-length\{[^}]*font-size:(\d+)px/, `${inCourse}:is(.rec-length, .rec-time, .rec-speed, .rec-status)`],
      [/\n\.rec-time\{[^}]*font-size:(\d+)px/, `${inCourse}:is(.rec-length, .rec-time, .rec-speed, .rec-status)`],
      [/\n\.rec-speed\{[^}]*font-size:(\d+)px/, `${inCourse}:is(.rec-length, .rec-time, .rec-speed, .rec-status)`],
      [/\n\.rec-status\{[^}]*font-size:(\d+)px/, `${inCourse}:is(.rec-length, .rec-time, .rec-speed, .rec-status)`],
      [/\n\.rec summary\{[^}]*font-size:(\d+)px/, `${inCourse}.rec summary`],
      [/\n\.rec-words\{[^}]*font-size:(\d+)px/, `${inCourse}.rec-words`],
      [/\nsummary:after\{[^}]*font-size:(\d+)px/, `${inCourse}summary::after`],
      [/\nsmall,\.muted\{[^}]*font-size:(\d+)px/, `${inCourse}:is(small, .muted)`],
    ];
    for (const [rule, selector] of pairs) expect(cssLength(riseRule(selector)["font-size"]), selector).toBe(px(rule));
    // Up to 760px wide style.css makes the page's text and the eyebrows a size smaller; so does rise.css.
    const narrow = /@media\(max-width:760px\)\{\n[^@]*/.exec(player)?.[0] ?? "";
    const riseNarrow = /@media \(max-width: 760px\) \{([^@]*)\n\}/.exec(look)?.[1] ?? "";
    expect(cssLength(/html\.rise \.skip \{ font-size: ([^;]+);/.exec(riseNarrow)?.[1] ?? "")).toBe(Number(/body\{font-size:(\d+)px\}/.exec(narrow)?.[1]));
    expect(cssLength(/\.eyebrow \{ font-size: ([^;]+);/.exec(riseNarrow)?.[1] ?? "")).toBe(Number(/\.eyebrow\{font-size:(\d+)px/.exec(narrow)?.[1]));
  });

  it("makes room for text twice as large instead of running off a 320px screen", () => {
    // Checked in a browser at 1440, 640 and 320px wide with the root size at 200%: every lesson, every flip card turned,
    // every tab, step and accordion open, the list of lessons open. These rules are what keeps it so.
    expect(riseRule("html.rise :is(.rz-shell, .rz-cover) .rec-row")["flex-wrap"]).toBe("wrap");
    const shrink = /\nhtml\.rise :is\(\.rz-shell, \.rz-cover\) :is\(([^{]*)\) \{ overflow-wrap: anywhere; \}/.exec(look)?.[1] ?? "";
    for (const part of ["summary", ".rz-option", ".rz-list a", ".rz-tabs [role=\"tab\"]", ".rz-pile button", ".rz-lesson-nav a"]) expect(shrink.split(", "), part).toContain(part);
    expect(riseRule(".rz-lesson-nav")["grid-template-columns"]).toBe("minmax(0, 1fr)");
    expect(look).toMatch(/@media \(max-width: 767px\) \{[^@]*\n {2}\.rz-stage \{ grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\); \}/);
    expect(riseRule("html.rise .rz-impact :is(ul, ol)")["max-width"]).toBe("100%");
    expect(riseRule("html.rise .rz-hero h1")["max-width"]).toBe("min(12em, 100%)");
  });
});

describe("the toolkit page on each front door", () => {
  it("serves One DSD the Rise copy with the DHS header, and keeps the analysis tool beside it", async () => {
    vi.stubEnv("PAC_UNIT", "dsd");
    const page = await (await GET()).text();
    expect(page).toContain('<html lang="en" class="rise">');
    expect(page).toContain('<link rel="stylesheet" href="/equity-toolkit-player/rise.css">');
    expect(page).toContain('<script src="/equity-toolkit-player/course-data-rise.js"></script><script src="/equity-toolkit-player/rise.js"></script><script src="/equity-toolkit-player/app.js"></script>');
    expect(page).toContain('<img class="dhs-header__logo" src="/equity-toolkit-player/logo-3x.webp"');
    expect(page).toContain("<strong>One DSD</strong> Disability Services Division");
    expect(page).toContain('<a id="tool-tab" href="#analysis-1">Analysis tool</a><a href="/ask">Ask</a>');
    expect(page).toContain('aria-label="Back to One DSD Learn">One DSD · Learn</a>');
    expect(page.match(/<header/g)).toHaveLength(1);
  });

  it("draws One DSD's header in the order Tab reaches it, with each tab as wide as its words, on narrow screens", async () => {
    vi.stubEnv("PAC_UNIT", "dsd");
    const header = /<header class="top dhs-header">[\s\S]*?<\/header>/.exec(await (await GET()).text())?.[0] ?? "";
    const id = header.indexOf('class="dhs-header__id"'), nav = header.indexOf("<nav "), back = header.indexOf('<a class="private"');
    expect(id).toBeGreaterThan(-1);
    expect(nav).toBeGreaterThan(id);
    expect(back).toBeGreaterThan(nav);
    expect(header.slice(nav)).toMatch(/<a href="\/ask">Ask<\/a><a href="\/work#start-decision">Find your starting point<\/a><\/nav>/);
    // Up to 760px wide the player's style.css draws its tabs last (order: 3), after "One DSD · Learn" though Tab reaches
    // them first, and stretches every tab, the last most of all (flex-grow: 99), so "Find your starting point" took
    // the spare room and "Cultural briefs" and "Analysis tool" broke over two lines. rise.css, loaded after it, keeps
    // the tabs in their place and each as wide as its words, over the whole of that range.
    const player = readFileSync("public/equity-toolkit-player/style.css", "utf8");
    expect(player).toMatch(/@media\(max-width:760px\)\{[^@]*\.top nav\{order:3;/);
    const opening = look.lastIndexOf("@media (max-width: 767px) {", look.indexOf("html.rise .dhs-header nav { order: 0;"));
    expect(opening).toBeGreaterThan(-1);
    const rules = look.slice(opening).split("\n}")[0];
    expect(rules).toMatch(/html\.rise \.dhs-header nav \{[^}]*order: 0;[^}]*justify-content: flex-start;/);
    expect(rules).toMatch(/html\.rise \.dhs-header nav a \{[^}]*flex: 0 1 auto;/);
    expect(Number(/@media \(max-width: (\d+)px\)/.exec(look.slice(opening))?.[1])).toBeGreaterThanOrEqual(760);
  });

  it("serves One DHS the player exactly as before", async () => {
    vi.stubEnv("PAC_UNIT", "dhs");
    const page = await (await GET()).text();
    for (const rise of ["rise.js", "rise.css", "course-data-rise.js", 'class="rise"', "dhs-header", "One DSD"]) expect(page, rise).not.toContain(rise);
    expect(page).toContain('<header class="top">');
    expect(page).toContain('<script src="/equity-toolkit-player/app.js"></script>');
  });
});
