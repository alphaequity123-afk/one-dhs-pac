/**
 * How each content slide of the Toolkit course is composed. One function for each slide, by its storyboard id: it
 * chooses a composition (compose.mjs), a photograph (photos.mjs) or a drawing, and gives it the storyboard's words.
 *
 * Two slides that follow one another never use the same composition. The slides every lesson has (its opening
 * photograph, its goals, its summary, "Your Turn" and the practice) look the same in every lesson, so a learner knows
 * them at once.
 */
import * as c from "./compose.mjs";
import { FOOT, RIGHT, split, strong, W, X } from "./compose.mjs";
import { across, box, paragraphs, setHeight, STAGE, textWidth } from "./kit.mjs";
import { PHOTOS, SHEET } from "./photos.mjs";

/** What each lesson's opening photograph shows once it is trimmed to a band across the slide. */
export const OPENERS = {
  2: "Two colleagues look down at their work together in a busy office.",
  3: "Three colleagues look over a laptop together.",
  4: "Two colleagues look down at the same work, side by side.",
  5: "A presenter points to bar charts on a screen while two colleagues watch.",
  6: "Two people smile and talk in a community kitchen.",
  7: "Three colleagues look over their work together.",
  8: "Three colleagues talk together by a bright window.",
  9: "Two colleagues look down at their work together.",
  10: "Two colleagues look down at their work, side by side.",
  11: "Two colleagues look over their work in a bright office.",
  12: "Three colleagues talk and listen over a laptop.",
  13: "Two colleagues look down at their work in a busy office.",
  14: "Three colleagues lay a row of folders along a meeting table.",
};

/**
 * The photograph beside each lesson's goals, and the one beside what to keep from it: which, how wide, which part of it,
 * and what is in view.
 */
export const GOALS = {
  1: ["map", { alt: "Two people listen at a table with a map and a notebook." }],
  2: ["02", { same: true }],
  3: ["03", { at: 0.278, alt: "Two colleagues look over a laptop together." }],
  4: ["04", { w: 528, same: true }],
  5: ["05", { w: 520, at: 0.715, alt: "A presenter points to bar charts on a screen." }],
  6: ["06", { w: 560, same: true }],
  7: ["07", { w: 496, alt: "Two colleagues compare options at a table." }],
  8: ["08", { at: 0.64, alt: "Two colleagues talk at a table with notebooks." }],
  9: ["09", { same: true }],
  10: ["10", { w: 504, same: true }],
  11: ["11", { w: 600, same: true }],
  12: ["12", { w: 540, at: 0.29, alt: "Two colleagues talk at a table with a laptop." }],
  13: ["13", { w: 620, same: true }],
  14: ["14", { w: 440, at: 0.8, alt: "Two colleagues talk at a meeting table." }],
};

export const KEEP = {
  1: ["01b", { at: 0.52, alt: "A woman explains a point at a table." }],
  2: ["reading", { at: 0.34, alt: "A woman points to a line on a page." }],
  3: ["03b", { at: 0.49, alt: "A call-taker with a headset works at a desk." }],
  4: ["going over", { at: 0.6325, alt: "A man reads a page at a desk." }],
  6: ["06c", { at: 0.355, alt: "A man makes a point with both hands at an evening meeting." }],
  7: ["07b", { at: 0.46, alt: "A woman in a winter coat and hat looks up as she talks at a bus stop." }],
  9: ["two pages", { at: 0.76, alt: "A woman reads a page at a desk." }],
  10: ["10c", { at: 0.51, alt: "A man in headphones looks up from a laptop." }],
  11: ["talking", { at: 0.2925, alt: "A woman explains a point at a desk." }],
  12: ["documents", { at: 0.795, alt: "A man at a desk looks up from a page." }],
};

/** The six steps as marks at the end of the title bar: the ones in view are white, the ones covered light blue. */
const steps = (d, barH, now, says) => c.marks(d, barH, { count: 6, now, done: Array.from({ length: Math.min(...now) }, (_, i) => i), numbered: true, says });
const STEPS_ROOM = c.marksRoom(6);

export const SLIDES = {
  // ----- Lesson 1 -----
  "L1-S02": (d, s) => c.underPhoto(d, s, PHOTOS["01"], s.on_screen, { alt: "Three colleagues talk through a proposal together." }),
  "L1-S04": (d, s) => c.besidePhoto(d, s, PHOTOS["01b"], s.on_screen, { w: 576, alt: "Two people talk at a table." }),
  "L1-S05": (d, s) => {
    // The vote is the line between the two: before it, the field is open and the word is large; after it, less can change.
    const top = c.open(d, s);
    const [before, open] = split(s.on_screen[0]), [after, closed] = split(s.on_screen[1]);
    const at = 800;
    d.field("Before the vote", box(0, top, at, STAGE.h - top), "light");
    d.field("After the vote", box(at, top, STAGE.w - at, STAGE.h - top), "navy");
    d.words("Before", { x: X, y: top + 104, w: at - X - 40 }, `${before}:`, { on: "light", size: 144, bold: true, role: "body" });
    d.words("What it can do before", { x: X, y: top + 312, w: at - X - 96 }, open, { on: "light", size: 44 });
    d.words("After", { x: at + 56, y: top + 168, w: RIGHT - at - 56 }, `${after}:`, { on: "navy", size: 48, bold: true, role: "second" });
    d.words("What it can do after", { x: at + 56, y: top + 312, w: RIGHT - at - 56 }, closed, { on: "navy", size: 32 });
  },
  "L1-S06": (d, s) => {
    const [full, long] = split(s.on_screen[0]), [scan, same] = split(s.on_screen[2]);
    const top = c.open(d, s, { design: "two-halves" });
    c.sideBySide(d, [
      { fill: "navy", head: full, items: [long, s.on_screen[1]] },
      { fill: "light", head: scan, items: [same, s.on_screen[3]] },
    ], top, { foot: 536, ladder: [36, 34, 32], most: 120, headSizes: [60, 56, 52, 48] });
    d.field("Foot 1", box(0, 520, 640, 200), "navy");
    d.field("Foot 2", box(640, 520, 640, 200), "light");
    // The full analysis is preparation and all six steps; the scan is the same six questions, shorter: the same six
    // blocks, on the same line, at less than half the height.
    const foot = 648, tall = 112, short = 44, step = 51, x0 = X + 202;
    d.described("The parts of each", box(X, foot - tall, W, tall), "The full analysis: preparation, then six steps at full length. The equity scan: the same six, each shorter.");
    d.mark("Preparation", box(X, foot - tall, 196, tall), "Preparation", { shape: "rectangle", fill: "white", size: 24 });
    for (let i = 0; i < 6; i++) {
      d.mark(`Step ${i + 1}`, box(x0 + i * step, foot - tall, 45, tall), strong(String(i + 1)), { shape: "rectangle", fill: "blue", size: 28 });
      d.mark(`Question ${i + 1}`, box(696 + i * step, foot - short, 45, short), strong(String(i + 1)), { shape: "rectangle", fill: "navy", size: 28 });
    }
  },
  "L1-S08": (d, s) => {
    const top = c.open(d, s);
    d.field("Field", box(0, top, STAGE.w, STAGE.h - top), "navy");
    const size = 148, gap = Math.round((W - size * 6) / 5), y = top + 72;
    d.described("Six steps", box(X, y, W, size), "Six numbered circles in a row, 1 to 6, joined by a line.");
    c.line(d, box(X + size / 2, y + size / 2 - 2, W - size, 4), "white");
    for (let i = 0; i < 6; i++) d.mark(`Step ${i + 1}`, box(X + i * (size + gap), y, size, size), strong(String(i + 1)), { fill: "white", size: 72 });
    d.words("Six steps", { x: X, y: y + size + 64, w: W }, s.on_screen[1], { on: "navy", size: 80, bold: true, role: "second" });
    d.words("What they do", { x: X, y: y + size + 64 + 124, w: W }, s.on_screen[0], { on: "navy", size: 40, role: "body" });
  },
  "L1-S09": (d, s) => {
    const top = c.open(d, s, { design: "two-halves", room: STEPS_ROOM });
    steps(d, top, [0, 1], "Steps 1 and 2 of 6.");
    bigSteps(d, top, s.on_screen, [{ x: 0, w: 640, fill: "navy" }, { x: 640, w: 640, fill: "blue" }]);
  },
  "L1-S10": (d, s) => {
    const top = c.open(d, s, { room: STEPS_ROOM });
    steps(d, top, [2, 3], "Steps 3 and 4 of 6.");
    const h = (STAGE.h - top) / 2;
    s.on_screen.forEach((text, i) => {
      const [n, name] = text.split(/\. /);
      const y = top + i * h, on = i ? "light" : "navy";
      d.field(`Step ${n} field`, box(0, y, STAGE.w, h), on);
      d.words(`Step ${n}`, { x: X, y, w: 176, h }, strong(n), { on, size: 208, valign: "middle", role: i ? undefined : "body" });
      d.words(`Step ${n} name`, { x: 296, y: y, w: RIGHT - 296, h }, name, { on, size: 60, bold: true, valign: "middle" });
    });
  },
  "L1-S11": (d, s) => {
    const top = c.open(d, s, { design: "two-halves", room: STEPS_ROOM });
    steps(d, top, [4, 5], "Steps 5 and 6 of 6.");
    const foot = 144;
    bigSteps(d, top, s.on_screen.slice(0, 2), [{ x: 0, w: 512, fill: "blue" }, { x: 512, w: 768, fill: "navy" }], STAGE.h - foot);
    d.field("What the steps give", box(0, STAGE.h - foot, STAGE.w, foot), "light");
    d.words("What the steps give", { x: X, y: STAGE.h - foot, w: W, h: foot }, s.on_screen[2], { on: "light", size: 40, bold: true, valign: "middle" });
  },
  "L1-S12": (d, s) => {
    // The guide stands on the policy at its side; the two it draws on sit beside it.
    const [guide, companion] = split(s.on_screen[0]);
    const top = c.open(d, s, { design: "key-point" });
    const at = 600, half = (STAGE.h - top) / 2;
    d.field("The guide", box(0, top, at, STAGE.h - top), "navy");
    d.words("The guide", { x: X, y: top + 136, w: at - X - 56 }, guide, { on: "navy", size: 80, bold: true, role: "body" });
    d.words("Its companion", { x: X, y: top + 136 + 230, w: at - X - 56 }, companion, { on: "navy", size: 40 });
    s.on_screen.slice(1).forEach((text, i) => {
      const on = i ? "light" : "blue";
      d.field(`Source ${i + 1}`, box(at, top + i * half, STAGE.w - at, half), on);
      d.words(`Source ${i + 1}`, { x: at + 56, y: top + i * half, w: RIGHT - at - 56, h: half }, text, { on, size: 40, bold: true, valign: "middle", role: i ? undefined : "second" });
    });
  },
  "L1-S13": (d, s) => c.besidePhoto(d, s, PHOTOS.hallway, s.on_screen, { side: "right", w: 592, fill: "light", same: true }),
  "L1-S14": (d, s) => {
    // The project as a line through time: the Toolkit belongs at its start, while the design is still being made.
    const top = c.open(d, s, { background: "light" });
    const y = 296, disc = 56, early = 520;
    d.described("The project", box(X, top + 32, W, 232), "A project as a line through time, from its start at the left to its finish at the right. The early part is dark and marked with the Toolkit. The rest, up to the finish, is pale.");
    d.field("The rest of the project", box(X + disc / 2, y - 12, W - disc, 24), "white");
    d.field("The early part", box(X + disc / 2, y - 12, early, 24), "navy");
    d.deco("Start", box(X, y - disc / 2, disc, disc), { shape: "circle", fill: "navy" });
    d.deco("Finish", box(RIGHT - disc, y - disc / 2, disc, disc), { shape: "circle", fill: "white" });
    d.text("The Toolkit", box(X, top + 48, 560, 84), strong("The Toolkit"), { size: 64, skip: true });
    d.text("Start label", box(X, y + 40, 200, 42), "Start", { size: 30, skip: true });
    const last = Math.ceil(textWidth("Finish", 30)) + 4;
    d.text("Finish label", box(RIGHT - last, y + 40, last, 42), "Finish", { size: 30, skip: true });
    const field = 408;
    d.field("Field", box(0, field, STAGE.w, STAGE.h - field), "navy");
    const [first, ...rest] = s.on_screen;
    d.words("Point 1", { x: X, y: field, w: 480, h: STAGE.h - field }, first, { on: "navy", size: 48, bold: true, valign: "middle", role: "body" });
    d.words("Reasons", { x: 616, y: field + 32, w: RIGHT - 616, h: STAGE.h - field - 64 }, rest, { on: "navy", size: 34, ruled: true, role: "second" });
  },

  // ----- Lesson 2 -----
  "L2-S02": (d, s) => c.besidePhoto(d, s, PHOTOS["two pages"], s.on_screen, { w: 520, same: true }),
  "L2-S04": (d, s) => {
    // Three things the paper has, and in the largest type the one it does not.
    const top = c.open(d, s);
    const [has, not, know] = s.on_screen;
    c.thoughts(d, has.split(", ").map(words => ({ fill: "light", words: words[0].toUpperCase() + words.slice(1) })), top, { foot: 320, ladder: [44] });
    for (const x of [427, 853]) c.line(d, box(x, top + 48, 2, 320 - top - 96), "navy");
    d.field("Field", box(0, 320, STAGE.w, STAGE.h - 320), "navy");
    d.words("What is missing", { x: X, y: 320 + 72, w: W, h: 124 }, not, { on: "navy", ladder: [88, 84, 80, 76], bold: true });
    d.words("What to do", { x: X, y: 320 + 72 + 150, w: W }, know, { on: "navy", size: 40 });
  },
  "L2-S05": (d, s) => c.menu(d, s, s.on_screen, ["l02s06sl", "l02s07sl", "l02s08sl", "l02s09sl"]),
  "L2-S06": (d, s) => {
    const top = c.open(d, s, { design: "key-point", room: c.marksRoom(4) });
    pattern(d, top, 1);
    c.keyAndRest(d, top, s.on_screen[0], s.on_screen.slice(1), { w: 744, keySizes: [80, 76, 72] });
  },
  "L2-S07": (d, s) => {
    const top = c.open(d, s, { background: "light", room: c.marksRoom(4) });
    pattern(d, top, 2);
    const at = 520;
    d.field("Field", box(0, top, at, STAGE.h - top), "navy");
    d.words("Points", { x: X, y: top + 24, w: at - X - 56, h: STAGE.h - top - 48 }, s.on_screen, { on: "navy", ruled: true, role: "body" });
    // One bar is known. The three beside it are open from top to bottom: nothing is known about them.
    const base = 600, x = at + 64;
    d.described("Chart", box(x, top + 48, RIGHT - x, FOOT - top - 48), "One solid bar marked “Statewide average”. Beside it, three empty dashed outlines marked “County”, “Language group” and “Disability group”: nothing is known about them.");
    d.field("Statewide average", box(x, base - 280, 176, 280), "navy");
    d.words("Statewide average label", { x, y: base + 14, w: 180 }, strong("Statewide average"), { on: "light", size: 26, skip: true });
    ["County", "Language group", "Disability group"].forEach((label, i) => {
      const left = x + 216 + i * 140;
      d.deco(`${label} unknown`, box(left, top + 56, 120, base - top - 56), { outline: "navy", stroke: 3, dashed: true });
      d.text(`${label} label`, box(left, base + 14, 136, 72), label, { size: 26, skip: true });
    });
    c.line(d, box(x - 16, base - 2, RIGHT - x + 16, 4), "navy");
  },
  "L2-S08": (d, s) => {
    // The burden is here now; the plan is a page on next year's calendar, with only a dashed line between them.
    const top = c.open(d, s, { background: "light", room: c.marksRoom(4) });
    pattern(d, top, 3);
    const foot = 528;
    d.field("Now", box(0, top, 536, foot - top), "navy");
    d.words("Now", { x: X, y: top, w: 400, h: foot - top }, s.on_screen[0], { on: "navy", size: 56, bold: true, valign: "middle", role: "body" });
    const page = box(840, top + 56, 360, foot - top - 112);
    c.line(d, box(564, (top + foot) / 2 - 3, 220, 6), "navy").dashed = true;
    d.deco("Later", box(772, (top + foot) / 2 - 20, 44, 40), { shape: "arrow", fill: "navy", stroke: 6 });
    d.field("Calendar page", page, "white");
    d.field("Calendar band", box(page.x, page.y, page.w, 56), "blue");
    for (const x of [page.x + 72, page.x + page.w - 96]) d.field("Calendar ring", box(x, page.y - 20, 24, 52), "navy");
    d.words("Next year", { x: page.x + 40, y: page.y + 56, w: page.w - 72, h: page.h - 56 }, s.on_screen[1], { on: "white", size: 38, bold: true, valign: "middle", role: "second" });
    d.field("Field", box(0, foot, STAGE.w, STAGE.h - foot), "blue");
    d.words("What it is", { x: X, y: foot, w: W, h: STAGE.h - foot }, s.on_screen[2], { on: "blue", size: 72, bold: true, valign: "middle" });
  },
  "L2-S09": (d, s) => {
    // Three steps down: what the analysis can still do falls away.
    const top = c.open(d, s, { background: "light", room: c.marksRoom(4) });
    pattern(d, top, 4);
    c.thoughts(d, s.on_screen.map((words, i) => ({ fill: i === 1 ? "blue" : "navy", words })), top, { valign: "top", tops: [0, 136, 272], ladder: [44] });
  },
  "L2-S11": (d, s) => c.thoughts(d, s.on_screen.map((words, i) => ({ fill: i === 0 || i === 3 ? "navy" : "light", words })), c.open(d, s), { cols: 2 }),
  "L2-S12": (d, s) => {
    const top = c.open(d, s);
    const h = (STAGE.h - top) / 2;
    c.answers(d, [s.on_screen.slice(0, 2), s.on_screen.slice(2)], [{ at: box(0, top, 680, h), fill: "light" }, { at: box(0, top + h, 680, h), fill: "navy" }]);
    c.photo(d, box(680, top, 600, STAGE.h - top), PHOTOS["02b"], { at: 0.3, same: true });
  },
  "L2-S13": (d, s) => {
    const top = c.open(d, s, { design: "two-halves" });
    c.answers(d, [s.on_screen.slice(0, 2), s.on_screen.slice(2)], [{ at: box(0, top, 640, STAGE.h - top), fill: "navy" }, { at: box(640, top, 640, STAGE.h - top), fill: "blue" }], { quote: [44, 40, 38, 36], answer: [60, 56, 52, 48], gap: 56 });
  },
  "L2-S15": (d, s) => c.sideBySide(d, s.on_screen.map((text, i) => ({ fill: ["navy", "blue", "light"][i], w: [432, 386, 462][i], head: split(text)[0], items: [split(text)[1]] })), c.open(d, s), { ladder: [42, 40, 38, 36] }),

  // ----- Lesson 3 -----
  "L3-S02": (d, s) => c.underPhoto(d, s, PHOTOS["three talk"], s.on_screen, { fill: "light", alt: "Three colleagues talk together in an office." }),
  "L3-S04": (d, s) => {
    // The team behind its table: four are there; two places are only outlines. The points lie on the table.
    const top = c.open(d, s, { background: "light" });
    const edge = 352, w = 164;
    d.described("The table", box(X, top + 24, W, edge - top - 24), "Six places behind a meeting table. Four people sit there. Two places are dashed outlines, marked “Missing”.");
    for (let i = 0; i < 6; i++) {
      const missing = i === 2 || i === 5, x = X + 82 + i * ((W - 164) / 5);
      c.behind(d, x, edge, w, { missing });
      if (missing) d.text("Missing", box(x - 70, edge - 48, 140, 38), strong("Missing"), { size: 26, align: "center", skip: true });
    }
    d.field("Table", box(0, edge, STAGE.w, STAGE.h - edge), "navy");
    c.columns(d, s.on_screen, edge, { ladder: [40, 38, 36] });
  },
  "L3-S05": (d, s) => c.menu(d, s, s.on_screen, ["l03s06sl", "l03s07sl", "l03s08sl", "l03s09sl"]),
  "L3-S06": (d, s) => {
    const top = c.besidePhoto(d, s, PHOTOS["03b"], s.on_screen, { side: "right", w: 640, same: true, room: c.marksRoom(4) });
    question(d, top, 1);
  },
  "L3-S07": (d, s) => {
    // Two circles, and in the place where they meet the person to look for: someone on the team who lives with the decision.
    const top = c.open(d, s, { background: "light", room: c.marksRoom(4) });
    question(d, top, 2);
    const at = 560, r = 200, y = top + (STAGE.h - top) / 2, left = at + 40 + r, right = RIGHT + 24 - r;
    d.field("Field", box(0, top, at, STAGE.h - top), "navy");
    d.words("Points", { x: X, y: top + 24, w: at - X - 56, h: STAGE.h - top - 48 }, s.on_screen, { on: "navy", ruled: true, role: "body" });
    d.described("Two circles", box(left - r, y - r, right - left + r * 2, r * 2), "Two circles that overlap, marked “People affected” and “Our team”. The dashed outline of a person stands where they overlap.");
    for (const x of [left, right]) d.deco("Circle", box(x - r, y - r, r * 2, r * 2), { shape: "circle", fill: "white" });
    for (const [x, colour] of [[left, "blue"], [right, "navy"]]) d.deco("Circle edge", box(x - r, y - r, r * 2, r * 2), { shape: "circle", outline: colour, stroke: 8 });
    c.figure(d, (left + right) / 2, y - 52, 104, { missing: true, on: "white" });
    d.text("People affected", box(left - r + 32, y - 40, 164, 84), strong("People affected"), { size: 30, skip: true });
    d.text("Our team", box(right + r - 178, y - 40, 150, 84), strong("Our team"), { size: 30, skip: true });
  },
  "L3-S08": (d, s) => {
    // Two pages to write on, side by side, and what an empty line on the second one means.
    const top = c.open(d, s, { background: "light", room: c.marksRoom(4) });
    question(d, top, 3);
    // The lines to write on start at one height on both pages, under the longer of the two headings.
    const foot = 584, tall = Math.max(...s.on_screen.slice(0, 2).map(words => setHeight(paragraphs(strong(words)), 44, 460)));
    s.on_screen.slice(0, 2).forEach((words, i) => {
      const page = box(i ? 660 : X, top + 40, 540, foot - top - 40);
      d.field(`Page ${i + 1}`, page, "white");
      d.field(`Page edge ${i + 1}`, box(page.x, page.y, page.w, 14), i ? "blue" : "navy");
      d.words(`Words ${i + 1}`, { x: page.x + 40, y: page.y + 40, w: page.w - 80 }, words, { on: "white", size: 44, bold: true, role: i ? "second" : "body" });
      for (let y = page.y + 40 + tall + 64; y < foot - 24; y += 62) c.line(d, box(page.x + 40, y, page.w - 80, 3), "navy");
    });
    d.field("Field", box(0, foot, STAGE.w, STAGE.h - foot), "navy");
    d.words("What it is", { x: X, y: foot, w: W, h: STAGE.h - foot }, s.on_screen[2], { on: "navy", size: 56, bold: true, valign: "middle" });
  },
  "L3-S09": (d, s) => {
    // Done is solid; planned is still an outline.
    const top = c.open(d, s, { background: "light", room: c.marksRoom(4) });
    question(d, top, 4);
    const h = STAGE.h - top, at = 800;
    d.field("Done", box(0, top, at, h / 2), "navy");
    d.words("Done", { x: X, y: top, w: at - X - 56, h: h / 2 }, s.on_screen[0], { on: "navy", size: 60, bold: true, valign: "middle", role: "body" });
    d.deco("Planned", box(24, top + h / 2 + 24, at - 48, h / 2 - 48), { outline: "navy", stroke: 5, dashed: true });
    d.words("Planned", { x: X, y: top + h / 2, w: at - X - 56, h: h / 2 }, s.on_screen[1], { on: "light", size: 60, bold: true, valign: "middle", role: "second" });
    d.field("Field", box(at, top, STAGE.w - at, h), "blue");
    d.words("Both", { x: at + 56, y: top, w: RIGHT - at - 56, h }, s.on_screen[2], { on: "blue", size: 48, bold: true, valign: "middle" });
  },
  "L3-S12": (d, s) => {
    // The same table: one person at first, two more, and one place still empty.
    const top = c.open(d, s, { background: "light" });
    const edge = 336, starts = [X, 424, 888], widths = [288, 408, 312], seats = [1, 2, 1];
    d.described("The table", box(X, top + 24, W, edge - top - 24), "The team behind its table: one person at first, then two more. One place is still a dashed outline.");
    starts.forEach((x, i) => { for (let n = 0; n < seats[i]; n++) c.behind(d, x + 82 + n * 188, edge, 164, { missing: i === 2, fill: i ? "navy" : "blue" }); });
    d.field("Table", box(0, edge, STAGE.w, STAGE.h - edge), "navy");
    s.on_screen.map(split).forEach(([when, who], i) => {
      d.words(`When ${i + 1}`, { x: starts[i], y: edge + 40, w: widths[i] }, `${when}:`, { on: "navy", size: 48, bold: true, role: i === 0 ? "body" : undefined });
      d.words(`Who ${i + 1}`, { x: starts[i], y: edge + 40 + 84, w: widths[i] }, who, { on: "navy", size: 38 });
    });
  },
  "L3-S14": (d, s) => c.besidePhoto(d, s, PHOTOS["three laptop"], s.on_screen, { side: "right", w: 704, fill: "navy", at: 0.2865, ladder: [40, 38], bold: true, alt: "Two colleagues talk at a table with a laptop." }),

  // ----- Lesson 4 -----
  "L4-S02": (d, s) => c.besidePhoto(d, s, PHOTOS.calendar, s.on_screen, { w: 536, same: true }),
  "L4-S04": (d, s) => {
    // One proposal, described once; then two things to say about it, kept apart.
    const top = c.open(d, s, { design: "two-halves" });
    const y = 272;
    d.field("Field", box(0, top, STAGE.w, y - top), "navy");
    d.words("First", { x: X, y: top, w: W, h: y - top }, s.on_screen[0], { on: "navy", size: 60, bold: true, valign: "middle" });
    c.sideBySide(d, s.on_screen.slice(1).map((text, i) => ({ fill: i ? "light" : "blue", w: i ? 716 : 564, head: split(text)[0], items: [split(text)[1]] })), y, { headSizes: [48], ladder: [44, 40, 38] });
  },
  "L4-S05": (d, s) => c.numbered(d, s.on_screen, c.open(d, s), { ladder: [64, 60, 56] }),
  "L4-S06": (d, s) => {
    const top = c.open(d, s, { design: "two-halves" });
    s.on_screen.forEach((words, i) => {
      const on = i ? "blue" : "navy", x = i * 640, room = c.inside(box(x, top, 640, STAGE.h - top));
      d.field(`Field ${i + 4}`, box(x, top, 640, STAGE.h - top), on);
      d.words(`Number ${i + 4}`, { x: room.x, y: top + 40, w: 200 }, strong(String(i + 4)), { on, size: 240, role: i ? undefined : "body" });
      d.words(`Words ${i + 4}`, { x: room.x, y: top + 344, w: room.w }, words, { on, size: 52, bold: true, role: i ? "second" : undefined });
    });
  },
  "L4-S07": (d, s) => {
    const top = c.open(d, s), at = 640, half = (STAGE.h - top) / 2;
    s.on_screen.map(split).forEach(([label, words], i) => {
      const on = i ? "light" : "navy", y = top + i * half;
      d.field(`Field ${i + 1}`, box(0, y, at, half), on);
      d.words(label, { x: X, y: y + 24, w: at - X - 56, h: half - 48 }, [strong(`${label}:`), words], { on, size: 40, valign: "middle", role: i ? "second" : "body" });
    });
    c.photo(d, box(at, top, STAGE.w - at, STAGE.h - top), PHOTOS["04b"], { alt: "Two people talk over tea at a kitchen table." });
  },
  "L4-S08": (d, s) => {
    // Who is missing is drawn as in lesson 3: a dashed outline of a person.
    const top = c.open(d, s, { design: "two-halves" });
    c.thoughts(d, s.on_screen.map((words, i) => ({ fill: i ? "light" : "navy", words })), top, { ladder: [60], valign: "bottom" });
    d.readAfterTitle(d.described("Who is missing", box(X, top + 56, W, 168), "Three dashed outlines of people in each half: they are missing from the proposal."));
    for (let i = 0; i < 6; i++) c.figure(d, (i < 3 ? X : 640 + 56) + 72 + (i % 3) * 168, top + 56, 168, { missing: true, fill: i < 3 ? "white" : "navy", on: i < 3 ? "navy" : "light" });
  },
  "L4-S09": (d, s) => c.keyPoint(d, s, s.on_screen[0], s.on_screen.slice(1), { w: 520, ladder: [44, 40, 38] }),
  "L4-S11": (d, s) => {
    const top = c.open(d, s, { design: "two-halves" });
    const foot = 568;
    c.thoughts(d, s.on_screen.slice(0, 2).map((text, i) => ({ fill: i ? "blue" : "navy", head: split(text)[0], words: split(text)[1] })), top, { foot, ladder: [60, 56, 52, 48], valign: "top" });
    d.field("Field", box(0, foot, STAGE.w, STAGE.h - foot), "light");
    d.words("Who calls today", { x: X, y: foot, w: W, h: STAGE.h - foot }, s.on_screen[2], { on: "light", size: 40, valign: "middle" });
  },
  "L4-S14": (d, s) => c.bands(d, s.on_screen, c.open(d, s)),

  // ----- Lesson 5 -----
  "L5-S02": (d, s) => c.besidePhoto(d, s, PHOTOS.figures, s.on_screen, { w: 536, same: true }),
  "L5-S04": (d, s) => {
    // The last question is about what is not there, so its field is only an outline.
    const top = c.open(d, s, { background: "light" });
    const h = (STAGE.h - top) / 4;
    c.bands(d, s.on_screen, top, { fills: ["navy", "blue", "navy", "light"], ladder: [48, 44, 40] });
    d.deco("What is missing", box(24, top + 3 * h + 20, STAGE.w - 48, h - 40), { outline: "navy", stroke: 5, dashed: true });
  },
  "L5-S05": (d, s) => c.menu(d, s, s.on_screen, ["l05s06sl", "l05s07sl", "l05s08sl", "l05s09sl"]),
  "L5-S06": (d, s) => requirement(d, c.keyPoint(d, s, s.on_screen[0], s.on_screen.slice(1), { w: 600, room: c.marksRoom(4) }), 1),
  "L5-S07": (d, s) => requirement(d, c.besidePhoto(d, s, PHOTOS["05b"], s.on_screen, { side: "right", w: 600, at: 0.34, same: true, room: c.marksRoom(4) }), 2),
  "L5-S08": (d, s) => requirement(d, c.keyPoint(d, s, s.on_screen[0], s.on_screen.slice(1), { w: 640, fill: "blue", keySizes: [72, 68, 64, 60], room: c.marksRoom(4) }), 3),
  "L5-S09": (d, s) => {
    const top = c.open(d, s, { background: "light", room: c.marksRoom(4) });
    requirement(d, top, 4);
    c.stairs(d, s.on_screen, top, { widths: [400, 448, 432] });
  },
  "L5-S11": (d, s) => {
    const top = c.open(d, s, { background: "light" });
    const y = 424;
    d.field("Field", box(0, top, STAGE.w, y - top), "navy");
    d.words("Why", { x: X, y: top, w: W, h: y - top }, s.on_screen[0], { on: "navy", ladder: [72, 68, 64], bold: true, valign: "middle", role: "body" });
    c.columns(d, s.on_screen.slice(1), y, { fill: "light", ladder: [42], bold: true, y: 72, widths: [382, 420, 206] });
  },
  "L5-S12": (d, s) => {
    // Nine people: a count under ten.
    const top = c.open(d, s, { background: "light", room: c.marksRoom(3) });
    small(d, top, 1);
    const at = 680;
    d.field("Field", box(0, top, at, STAGE.h - top), "navy");
    d.words("Points", { x: X, y: top + 24, w: at - X - 56, h: STAGE.h - top - 48 }, s.on_screen, { on: "navy", ruled: true, role: "body" });
    d.described("Nine people", box(at + 56, top + 40, RIGHT - at - 56, 528), "Nine people drawn in three rows: a count under ten.");
    for (let i = 0; i < 9; i++) c.figure(d, at + 56 + 76 + (i % 3) * 168, top + 32 + Math.floor(i / 3) * 184, 136);
  },
  "L5-S13": (d, s) => {
    const top = c.open(d, s, { room: c.marksRoom(3) });
    small(d, top, 2);
    c.bands(d, s.on_screen, top, { fills: ["blue", "navy", "light"], ladder: [52, 48, 44] });
  },
  "L5-S14": (d, s) => small(d, c.besidePhoto(d, s, PHOTOS.writing, s.on_screen, { side: "right", w: 600, same: true, room: c.marksRoom(3) }), 3),
  "L5-S15": (d, s) => {
    // What each kind of evidence looks like: figures, what people say, and the reasons under a gap.
    const top = c.open(d, s);
    const fills = ["navy", "blue", "light"], w = [427, 426, 427];
    let x = 0;
    d.described("Three kinds", box(X, top + 48, W, 300), "A bar chart for numbers, two speech bubbles for experience, and for causes a box with lines down to the two boxes under it.");
    s.on_screen.forEach((words, i) => {
      const room = c.inside(box(x, top, w[i], STAGE.h - top));
      d.field(`Field ${i + 1}`, box(x, top, w[i], STAGE.h - top), fills[i]);
      if (i === 0) c.bars(d, box(room.x, top + 56, 280, 280), [110, 190, 150, 270].map(h => ({ h, fill: "white" })), { base: "white" });
      if (i === 1) speech(d, room.x, top + 64);
      if (i === 2) roots(d, room.x, top + 64, 290);
      d.words(words, { x: room.x, y: 568, w: room.w }, words, { on: fills[i], size: 52, bold: true, role: i === 0 ? "body" : i === 1 ? "second" : undefined });
      x += w[i];
    });
  },
  "L5-S16": (d, s) => {
    const top = evidence(d, s, 0), at = 792;
    d.words("Points", { x: X, y: top + 16, w: at - X - 40, h: STAGE.h - top - 40 }, s.on_screen, { on: "light", ruled: true, ladder: [38, 36, 34], role: "body" });
    d.described("Chart", box(at, top + 56, RIGHT - at, 400), "Bars of different heights, one for each group. No numbers are shown.");
    c.bars(d, box(at + 16, top + 56, RIGHT - at - 32, 400), [190, 320, 240, 390, 130].map((h, i) => ({ h, fill: i % 2 ? "blue" : "navy" })));
  },
  "L5-S17": (d, s) => {
    const top = evidence(d, s, 1), at = 640;
    c.photo(d, box(0, top, at, STAGE.h - top), PHOTOS["05c"], { same: true });
    d.words("Points", { x: at + 56, y: top + 16, w: RIGHT - at - 56, h: STAGE.h - top - 40 }, s.on_screen, { on: "light", ruled: true, ladder: [40, 38, 36], role: "body" });
  },
  "L5-S18": (d, s) => {
    const top = evidence(d, s, 2), at = 640;
    d.described("Causes", box(X, top + 64, at - X - 64, 376), "A box marked “Gap”, with lines down to the two boxes under it: a solid one marked “Documented” and a dashed one marked “Assumption”.");
    roots(d, X, top + 64, at - X - 64, { h: 376, labels: ["Gap", "Documented", "Assumption"] });
    d.words("Points", { x: at + 24, y: top + 16, w: RIGHT - at - 24, h: STAGE.h - top - 40 }, s.on_screen, { on: "light", ruled: true, ladder: [40, 38, 36], role: "body" });
  },
  "L5-S20": (d, s) => {
    const top = c.open(d, s, { background: "light" });
    const at = 600, [first, ...rest] = s.on_screen, half = top + (STAGE.h - top) / 2, x = at + 56, w = RIGHT - x;
    const [figure, ...words] = first.split(" ");
    d.field("Field", box(0, top, at, STAGE.h - top), "navy");
    d.words("Share", { x: X, y: top + 72, w: at - X - 32 }, strong(figure), { on: "navy", size: 216, role: "body" });
    d.words("Share of what", { x: X, y: top + 72 + 280, w: at - X - 56 }, words.join(" "), { on: "navy", size: 48 });
    // Nearly half of one bar; and one bar twice as long as another.
    d.field("Field 2", box(at, top, STAGE.w - at, half - top), "blue");
    d.words("Counties", { x, y: top + 32, w }, rest[0], { on: "blue", size: 40, role: "second" });
    d.described("Nearly half", box(x, half - 88, w, 48), "A bar filled to just under its middle.");
    d.deco("Whole", box(x, half - 88, w, 48), { outline: "white", stroke: 4 });
    d.deco("Nearly half filled", box(x, half - 88, w * 0.47, 48), { fill: "white", stroke: 1 });
    d.words("Interpreter", { x, y: half + 28, w }, rest[1], { on: "light", size: 40 });
    // Each bar carries its name.
    d.described("Twice as long", box(x, half + 144, w, 120), "Two bars. The second is twice as long as the first.");
    d.mark("Standard call", box(x, half + 144, w / 2, 56), "Standard call", { shape: "rectangle", fill: "blue", size: 30, read: true });
    d.mark("Call with an interpreter", box(x, half + 208, w, 56), "Call with an interpreter", { shape: "rectangle", fill: "navy", size: 30, read: true });
  },
  "L5-S21": (d, s) => c.keyPoint(d, s, s.on_screen[0], s.on_screen.slice(1), { side: "right", w: 640, ladder: [44, 40, 38], keySizes: [56, 52, 48] }),
  "L5-S24": (d, s) => {
    // One average, and the groups inside it: some stand over it and some under.
    const top = c.open(d, s, { background: "light", room: c.marksRoom(5) });
    part(d, top, [0]);
    const at = 520, base = 640, y = top + 56, h = base - y;
    d.field("Field", box(0, top, at, STAGE.h - top), "navy");
    d.words("Points", { x: X, y: top + 24, w: at - X - 56, h: STAGE.h - top - 48 }, s.on_screen, { on: "navy", ruled: true, role: "body" });
    d.described("The average apart", box(at + 48, y, RIGHT - at - 48, h), "One solid bar, the average, splits into five bars of different heights, one for each group. A dashed line at the height of the average crosses them. No numbers are shown.");
    d.field("Average", box(at + 64, base - 280, 128, 280), "navy");
    d.mark("Average label", box(at + 66, base - 160, 124, 48), strong("Average"), { shape: "rectangle", fill: "navy", size: 28 });
    d.deco("Splits into", box(at + 208, base - 176, 64, 40), { shape: "arrow", fill: "navy", stroke: 6 });
    c.bars(d, box(at + 296, y, RIGHT - at - 312, h), [400, 230, 330, 140, 290].map(height => ({ h: height, fill: "blue" })));
    c.line(d, box(at + 64, base - 282, RIGHT - at - 64, 4), "navy").dashed = true;
  },
  "L5-S25": (d, s) => {
    const top = c.open(d, s, { design: "two-halves", room: c.marksRoom(5) });
    part(d, top, [1, 2]);
    c.sideBySide(d, [{ fill: "navy", w: 622, head: "The story", items: s.on_screen.slice(0, 1) }, { fill: "light", head: "Success", items: s.on_screen.slice(1) }], top, { headSizes: [72], ladder: [40], most: 190 });
  },
  "L5-S26": (d, s) => {
    const top = c.open(d, s, { room: c.marksRoom(5) });
    part(d, top, [3, 4]);
    const y = top + 360;
    d.field("Privacy field", box(0, top, STAGE.w, y - top), "navy");
    d.words("Privacy", { x: X, y: top, w: 360, h: y - top }, "Privacy", { on: "navy", size: 64, bold: true, valign: "middle" });
    d.words("Privacy points", { x: 520, y: top + 32, w: RIGHT - 520, h: y - top - 64 }, s.on_screen.slice(0, 2), { on: "navy", ruled: true, size: 44, role: "body" });
    d.field("Barrier field", box(0, y, STAGE.w, STAGE.h - y), "light");
    d.words("The barrier", { x: X, y, w: 380, h: STAGE.h - y }, "The barrier", { on: "light", size: 64, bold: true, valign: "middle" });
    d.words("Barrier point", { x: 520, y, w: RIGHT - 520, h: STAGE.h - y }, s.on_screen[2], { on: "light", size: 44, valign: "middle", role: "second" });
  },

  // ----- Lesson 6 -----
  "L6-S02": (d, s) => c.underPhoto(d, s, PHOTOS.listening, s.on_screen, { ladder: [40, 38, 36], alt: "One person explains while another listens." }),
  "L6-S04": (d, s) => {
    // Three questions, and what comes back to the people who answered them.
    const top = c.open(d, s), foot = 552;
    c.thoughts(d, s.on_screen.slice(0, 3).map((words, i) => ({ fill: ["navy", "blue", "navy"][i], words })), top, { foot, ladder: [52, 48, 44] });
    d.field("Field", box(0, foot, STAGE.w, STAGE.h - foot), "light");
    d.words("Reporting back", { x: X, y: foot, w: W, h: STAGE.h - foot }, s.on_screen[3], { on: "light", size: 52, bold: true, valign: "middle" });
  },
  "L6-S05": (d, s) => c.menu(d, s, s.on_screen, ["l06s06sl", "l06s07sl", "l06s08sl"], { cols: 1 }),
  "L6-S06": (d, s) => ready(d, c.besidePhoto(d, s, PHOTOS.page, s.on_screen, { w: 560, same: true, room: c.marksRoom(3) }), 1),
  "L6-S07": (d, s) => {
    // The planner's five headings, as the sheet a person fills in.
    const top = c.open(d, s, { background: "light", room: c.marksRoom(3) });
    ready(d, top, 2);
    const h = STAGE.h - top, [use, five, follow] = s.on_screen;
    d.field("Field 1", box(0, top, 360, h), "navy");
    d.words("Use", { x: X, y: top + 24, w: 248, h: h - 48 }, use, { on: "navy", ladder: [52, 48], bold: true, valign: "middle", role: "body" });
    d.field("Sheet", box(400, top + 40, 440, h - 80), "white");
    d.deco("Sheet edge", box(400, top + 40, 440, 16), { fill: "blue", stroke: 1 });
    d.words("Planner", { x: 440, y: top + 84, w: 360, h: h - 152 }, five.split(", ").map(word => word[0].toUpperCase() + word.slice(1)), { on: "white", style: "list", marks: "box", ruled: true, size: 38, role: "second" });
    d.field("Field 3", box(880, top, STAGE.w - 880, h), "blue");
    d.words("Follow up", { x: 936, y: top + 24, w: RIGHT - 936, h: h - 48 }, follow, { on: "blue", ladder: [52, 48], bold: true, valign: "middle" });
  },
  "L6-S08": (d, s) => ready(d, c.keyPoint(d, s, s.on_screen[0], s.on_screen.slice(1), { w: 600, keySizes: [64, 60, 56, 52], room: c.marksRoom(3) }), 3),
  "L6-S09": (d, s) => {
    const top = c.open(d, s), y = 336;
    d.field("Field", box(0, top, STAGE.w, y - top), "light");
    d.words("Some issues", { x: X, y: top, w: W, h: y - top }, s.on_screen[0], { on: "light", ladder: [64, 60, 56], bold: true, valign: "middle", role: "body" });
    c.thoughts(d, s.on_screen.slice(1).map((words, i) => ({ fill: ["navy", "blue", "navy"][i], words })), y, { ladder: [56, 52, 48, 44], valign: "bottom" });
  },
  "L6-S10": (d, s) => {
    const top = formal(d, s, 0);
    c.keyAndRest(d, top, s.on_screen[0], s.on_screen.slice(1), { fill: "light", rest: "light", w: 640, keySizes: [60, 56, 52, 48], ladder: [38, 36, 34] });
    c.line(d, box(639, top + 48, 3, STAGE.h - top - 96), "blue");
  },
  "L6-S11": (d, s) => {
    const top = formal(d, s, 1);
    d.words("Where it goes", { x: X, y: top + 40, w: W }, s.on_screen[0], { on: "light", size: 56, bold: true, role: "body" });
    const y = 480;
    c.thoughts(d, s.on_screen.slice(1).map((words, i) => ({ fill: i ? "blue" : "navy", words })), y, { ladder: [48, 44, 40] });
  },
  "L6-S12": (d, s) => {
    const top = formal(d, s, 2);
    c.photo(d, box(0, top, 592, STAGE.h - top), PHOTOS.hallway, { same: true });
    d.words("Points", { x: 648, y: top + 16, w: RIGHT - 648, h: STAGE.h - top - 40 }, s.on_screen, { on: "light", ruled: true, ladder: [44, 40, 38], role: "body" });
  },
  "L6-S14": (d, s) => {
    // Twenty were in the webinar. Those not yet heard are outlines; so are the sessions still to come.
    const top = c.open(d, s, { background: "light" });
    const edge = 336, starts = [X, 472, 864], widths = [336, 336, 336];
    d.described("Who was heard", box(X, top + 24, W, edge - top - 40), "Twenty small figures for the twenty county supervisors in the webinar. Beside them, three dashed outlines for the people not yet heard.");
    for (let i = 0; i < 20; i++) c.figure(d, starts[0] + 21 + (i % 7) * 48, top + 20 + Math.floor(i / 7) * 66, 44);
    for (let i = 0; i < 3; i++) c.figure(d, starts[1] + 54 + i * 116, top + 72, 116, { missing: true });
    d.field("Day", box(starts[2], top + 36, 336, 152), "white");
    d.deco("Day edge", box(starts[2], top + 36, 336, 40), { fill: "blue", stroke: 1 });
    d.text("Tuesday evening", box(starts[2] + 24, top + 108, 300, 48), strong("Tuesday evening"), { size: 32, skip: true });
    d.field("Field", box(0, edge, STAGE.w, STAGE.h - edge), "navy");
    s.on_screen.map(split).forEach(([label, words], i) => {
      d.words(`Label ${i + 1}`, { x: starts[i], y: edge + 36, w: widths[i] }, `${label}:`, { on: "navy", size: 40, bold: true, role: i === 0 ? "body" : undefined });
      d.words(`Words ${i + 1}`, { x: starts[i], y: edge + 36 + 124, w: widths[i] }, words, { on: "navy", size: 34 });
    });
  },
  "L6-S16": (d, s) => c.bands(d, s.on_screen, c.open(d, s), { ladder: [56, 52, 48] }),
  "L6-S17": (d, s) => tip(d, c.besidePhoto(d, s, PHOTOS["06b"], s.on_screen, { side: "right", w: 560, same: true, room: c.marksRoom(3) }), 1),
  "L6-S18": (d, s) => {
    const top = c.open(d, s, { background: "light", room: c.marksRoom(3) });
    tip(d, top, 2);
    c.cascade(d, s.on_screen, top);
  },
  "L6-S19": (d, s) => tip(d, c.keyPoint(d, s, s.on_screen[0], s.on_screen.slice(1), { side: "right", w: 600, room: c.marksRoom(3), ladder: [44, 40, 38] }), 3),

  // ----- Lesson 7 -----
  "L7-S02": (d, s) => c.underPhoto(d, s, PHOTOS.explaining, s.on_screen, { ladder: [34, 32], alt: "One colleague explains a point to another." }),
  "L7-S04": (d, s) => {
    // The two sides of the title, as two weights that hang from one beam.
    const top = c.open(d, s, { background: "light" });
    const at = 640, x = X, w = at - X - 56, beam = top + 88, middle = x + w / 2;
    d.described("Balance", box(x, top + 56, w, 520), "A balance. “Benefits” hangs from one end of its beam and “Burdens” from the other, at the same height.");
    c.line(d, box(middle - 6, beam, 12, 440), "navy");
    c.line(d, box(x + 106, beam, w - 212, 12), "navy");
    d.deco("Foot", box(middle - 120, beam + 440, 240, 20), { fill: "navy", stroke: 1 });
    ["Benefits", "Burdens"].forEach((label, i) => {
      const left = i ? x + w - 212 : x;
      c.line(d, box(left + 103, beam, 6, 150), "navy");
      d.mark(label, box(left, beam + 150, 212, 94), strong(label), { shape: "rectangle", fill: i ? "navy" : "blue", size: 36 });
    });
    d.field("Field", box(at, top, STAGE.w - at, STAGE.h - top), "navy");
    d.words("Points", { x: at + 56, y: top + 24, w: RIGHT - at - 56, h: STAGE.h - top - 48 }, s.on_screen, { on: "navy", ruled: true, role: "body" });
  },
  "L7-S05": (d, s) => {
    // Five questions that climb from analysis to action.
    const top = c.open(d, s, { background: "light" });
    d.words("Five questions", { x: X, y: top + 48, w: 640 }, s.on_screen[0], { on: "light", size: 64, bold: true, role: "body" });
    d.described("Five steps up", box(X, 240, W, 440), "Five steps that rise from left to right, numbered 1 to 5.");
    for (let i = 0; i < 5; i++) {
      const at = box(i * 256, 584 - i * 88, 256, 136 + i * 88), on = i % 2 ? "blue" : "navy";
      d.field(`Step ${i + 1}`, at, on);
      d.words(`Number ${i + 1}`, { x: i ? at.x + 40 : X, y: at.y + 24, w: 96 }, strong(String(i + 1)), { on, size: 72, skip: true });
    }
  },
  "L7-S06": (d, s) => {
    const top = c.open(d, s, { background: "light", room: c.marksRoom(5) });
    five(d, top, 1);
    const at = 640;
    d.field("Field", box(0, top, at, STAGE.h - top), "navy");
    d.words("Points", { x: X, y: top + 24, w: at - X - 56, h: STAGE.h - top - 48 }, s.on_screen, { on: "navy", ruled: true, role: "body" });
    d.described("Two doors", box(at + 64, top + 72, RIGHT - at - 64, STAGE.h - top - 72), "Two doors. One stands open; the other is closed.");
    const y = top + 72, h = STAGE.h - y - 48, w = 208;
    // The open one: a light room behind its frame, and its door seen edge on.
    d.deco("Open doorway", box(at + 64, y, w, h), { fill: "white", outline: "navy", stroke: 10 });
    d.deco("Open door", box(at + 64, y, 56, h), { fill: "blue", stroke: 1 });
    d.deco("Closed door", box(at + 64 + w + 80, y, w, h), { fill: "navy", outline: "navy", stroke: 10 });
    d.deco("Handle", box(at + 64 + w + 80 + w - 52, y + h / 2 - 12, 24, 24), { shape: "circle", fill: "white", stroke: 1 });
    c.line(d, box(at, STAGE.h - 48, STAGE.w - at, 6), "navy");
  },
  "L7-S07": (d, s) => five(d, c.besidePhoto(d, s, PHOTOS["07b"], s.on_screen, { side: "right", w: 584, same: true, room: c.marksRoom(5) }), 2),
  "L7-S08": (d, s) => {
    // The intended impact in the middle, and what spreads out beyond it.
    const top = c.open(d, s, { background: "navy", room: c.marksRoom(5) });
    five(d, top, 3);
    d.words("Points", { x: X, y: top + 24, w: 520, h: STAGE.h - top - 48 }, s.on_screen, { on: "navy", ruled: true, ladder: [44, 40, 38], role: "body" });
    const x = 944, y = top + (STAGE.h - top) / 2;
    d.described("Beyond the intended", box(x - 256, y - 256, 512, 512), "A solid circle marked “Intended”, with two wider rings around it. The rings are dashed.");
    for (const r of [252, 176]) d.deco("Ring", box(x - r, y - r, r * 2, r * 2), { shape: "circle", outline: "white", stroke: 5, dashed: true });
    d.deco("Intended impact", box(x - 100, y - 100, 200, 200), { shape: "circle", fill: "white" });
    d.mark("Intended", box(x - 88, y - 30, 176, 60), strong("Intended"), { shape: "rectangle", fill: "white", size: 32 });
  },
  "L7-S09": (d, s) => {
    const top = c.open(d, s, { room: c.marksRoom(5) });
    five(d, top, 4);
    c.bands(d, s.on_screen, top, { fills: ["light", "navy", "blue"], ladder: [56, 52, 48] });
  },
  "L7-S10": (d, s) => {
    const top = c.open(d, s, { design: "key-point", room: c.marksRoom(5) });
    five(d, top, 5);
    c.keyAndRest(d, top, s.on_screen[0], s.on_screen.slice(1), { side: "right", w: 640, ladder: [44, 40, 38] });
  },
  "L7-S12": (d, s) => c.menu(d, s, s.on_screen, ["l07s13sl", "l07s14sl", "l07s15sl", "l07s16sl"]),
  "L7-S13": (d, s) => guiding(d, c.besidePhoto(d, s, PHOTOS["front desk"], s.on_screen, { w: 464, same: true, ladder: [40, 38, 36, 34], room: c.marksRoom(4) }), 1),
  "L7-S14": (d, s) => {
    const top = c.open(d, s, { room: c.marksRoom(4) }), foot = 544;
    guiding(d, top, 2);
    c.thoughts(d, s.on_screen.slice(0, 2).map((words, i) => ({ fill: i ? "blue" : "navy", words })), top, { foot, ladder: [60, 56, 52] });
    d.field("Field", box(0, foot, STAGE.w, STAGE.h - foot), "light");
    d.words("Built in", { x: X, y: foot + 24, w: W, h: STAGE.h - foot - 48 }, s.on_screen[2], { on: "light", size: 56, bold: true, valign: "middle" });
  },
  "L7-S15": (d, s) => guiding(d, c.keyPoint(d, s, s.on_screen[0], s.on_screen.slice(1), { w: 680, keySizes: [60, 56, 52], ladder: [44, 40, 38], room: c.marksRoom(4) }), 3),
  "L7-S16": (d, s) => {
    // What shows above the surface, and what is under it.
    const top = c.open(d, s, { background: "light", room: c.marksRoom(4) });
    guiding(d, top, 4);
    const at = 560, ground = top + 208, x = X, w = at - X - 56;
    d.field("Under the surface", box(0, ground, at, STAGE.h - ground), "navy");
    d.described("Above and below", box(x, top + 48, w, STAGE.h - top - 96), "A box marked “How it shows up” above the surface. A line runs down from it, deep under the surface, to a box marked “Why it exists”.");
    d.mark("How it shows up", box(x, top + 64, w, 88), strong("How it shows up"), { shape: "rectangle", fill: "blue", size: 36 });
    c.line(d, box(x + w / 2 - 4, top + 152, 8, ground - top - 152), "navy");
    c.line(d, box(x + w / 2 - 4, ground, 8, 200), "white");
    d.mark("Why it exists", box(x, ground + 200, w, 94), strong("Why it exists"), { shape: "rectangle", fill: "white", size: 44 });
    d.words("Points", { x: at + 56, y: top + 24, w: RIGHT - at - 56, h: STAGE.h - top - 48 }, s.on_screen, { on: "light", ruled: true, ladder: [44, 40, 38], role: "body" });
  },
  "L7-S18": (d, s) => {
    const top = c.open(d, s), y = 320;
    d.field("Field", box(0, top, STAGE.w, y - top), "light");
    d.words("The phone", { x: X, y: top + 24, w: W, h: y - top - 48 }, s.on_screen[0], { on: "light", ladder: [56, 52, 48], bold: true, valign: "middle", role: "body" });
    c.thoughts(d, s.on_screen.slice(1).map((text, i) => ({ fill: ["navy", "blue", "navy"][i], head: split(text)[0], words: split(text)[1] })), y, { widths: [450, 388, 442], ladder: [38, 36], valign: "top" });
  },
  "L7-S21": (d, s) => c.bands(d, s.on_screen, c.open(d, s), { fills: ["light", "navy", "blue"], ladder: [52, 48] }),
  "L7-S22": (d, s) => fourth(d, c.besidePhoto(d, s, PHOTOS.copier, s.on_screen, { side: "right", w: 600, at: 0.46, same: true, room: c.marksRoom(3) }), 1),
  "L7-S23": (d, s) => {
    // A change is solid; a promise is only an outline.
    const top = c.open(d, s, { background: "light", room: c.marksRoom(3) }), foot = 552;
    fourth(d, top, 2);
    c.thoughts(d, s.on_screen.slice(0, 2).map((words, i) => ({ fill: i ? "light" : "navy", words })), top, { foot, ladder: [56, 52, 48] });
    d.deco("Only an outline", box(664, top + 24, 592, foot - top - 48), { outline: "navy", stroke: 5, dashed: true });
    d.field("Field", box(0, foot, STAGE.w, STAGE.h - foot), "blue");
    d.words("Built in", { x: X, y: foot + 24, w: W, h: STAGE.h - foot - 48 }, s.on_screen[2], { on: "blue", ladder: [56, 52, 48], bold: true, valign: "middle" });
  },
  "L7-S24": (d, s) => fourth(d, c.keyPoint(d, s, s.on_screen[0], s.on_screen.slice(1), { side: "right", w: 640, fill: "blue", ladder: [44, 40, 38], room: c.marksRoom(3) }), 3),

  // ----- Lesson 8 -----
  "L8-S02": (d, s) => c.besidePhoto(d, s, PHOTOS.folder, s.on_screen, { w: 600, same: true }),
  "L8-S04": (d, s) => {
    // A page with six sentences on it, and room for four more.
    const top = c.open(d, s, { background: "light" }), at = 720;
    d.field("Field", box(0, top, at, STAGE.h - top), "navy");
    d.words("Points", { x: X, y: top + 24, w: at - X - 56, h: STAGE.h - top - 48 }, s.on_screen, { on: "navy", ruled: true, ladder: [48, 44, 40], role: "body" });
    const x = at + 88, w = STAGE.w - at - 176, y = top + 40;
    d.described("One page", box(x, y, w, STAGE.h - y - 40), "One page with ten lines on it: six solid ones, and four dashed ones for the sentences that may follow.");
    d.field("Page", box(x, y, w, STAGE.h - y - 40), "white");
    for (let i = 0; i < 10; i++) {
      const row = box(x + 40, y + 48 + i * 45, w - (i % 3 === 2 ? 144 : 80), 20);
      if (i < 6) d.deco(`Sentence ${i + 1}`, row, { fill: i ? "blue" : "navy", stroke: 1 });
      else d.deco(`Sentence ${i + 1}`, row, { outline: "blue", stroke: 3, dashed: true });
    }
  },
  "L8-S05": (d, s) => bigSteps(d, c.open(d, s), s.on_screen.map((words, i) => `${i + 1}. ${words}`), across3(["navy", "blue", "light"])),
  "L8-S06": (d, s) => c.numbered(d, s.on_screen, c.open(d, s), { start: 4 }),
  "L8-S08": (d, s) => c.stacked(d, s.on_screen.map((text, i) => ({ fill: ["navy", "blue", "navy", "light"][i], head: `${split(text)[0]}:`, words: split(text)[1] })), c.open(d, s), { headW: 400, headSizes: [48, 44], ladder: [44, 40] }),
  "L8-S09": (d, s) => c.thoughts(d, s.on_screen.map((words, i) => ({ fill: ["light", "navy", "navy", "blue"][i], words })), c.open(d, s), { cols: 2, ladder: [56, 52, 48] }),
  "L8-S11": (d, s) => c.besidePhoto(d, s, PHOTOS["08b"], s.on_screen, { side: "right", w: 600, same: true }),
  "L8-S14": (d, s) => c.bands(d, s.on_screen, c.open(d, s), { fills: ["blue", "navy", "light"], ladder: [56, 52, 48] }),
  "L8-S15": (d, s) => c.keyPoint(d, s, s.on_screen[0], s.on_screen.slice(1), { w: 600, keySizes: [72, 68, 64, 60], ladder: [44, 40, 38] }),
  "L8-S16": (d, s) => {
    const top = c.open(d, s, { background: "light" });
    c.keyAndRest(d, top, s.on_screen[0], s.on_screen.slice(1), { side: "right", w: 600, fill: "blue", keySizes: [64, 60, 56], ladder: [44, 40, 38] });
  },

  // ----- Lesson 9 -----
  "L9-S02": (d, s) => c.underPhoto(d, s, PHOTOS.card, s.on_screen, { ladder: [34, 32, 30], alt: "Two people smile at each other across a desk." }),
  "L9-S04": (d, s) => {
    // The photograph whole, so the wall of notes stays in view.
    const top = c.open(d, s, { design: "words-on-navy" });
    const at = 832, foot = top + 468;
    c.photo(d, box(0, top, at, foot - top), PHOTOS["09b"]);
    d.field("Field", box(at, top, STAGE.w - at, foot - top), "navy");
    d.words("Points", { x: at + 48, y: top + 24, w: RIGHT - at - 48, h: foot - top - 48 }, s.on_screen.slice(0, 3), { on: "navy", ruled: true, ladder: [38, 36, 34], role: "body" });
    d.field("Where plans fail", box(0, foot, STAGE.w, STAGE.h - foot), "light");
    d.words("Where plans fail", { x: X, y: foot + 24, w: W, h: STAGE.h - foot - 48 }, s.on_screen[3], { on: "light", ladder: [44, 42, 40], bold: true, valign: "middle", role: "second" });
  },
  "L9-S05": (d, s) => {
    // One strategy, and the same width in four steps.
    const top = c.open(d, s, { background: "light" }), y = 392;
    const [strategy, how] = split(s.on_screen[0]), [actions, broken] = split(s.on_screen[1]);
    d.field("Strategy field", box(0, top, STAGE.w, y - top), "navy");
    d.words("Strategy", { x: X, y: top + 40, w: W }, `${strategy}:`, { on: "navy", size: 80, bold: true, role: "body" });
    d.words("Strategy words", { x: X, y: top + 160, w: W, h: y - top - 184 }, how, { on: "navy", ladder: [44, 40] });
    d.described("Four steps", box(X, y + 40, W, 72), "One bar as wide as the slide, broken into four.");
    for (const at of across(4, X, y + 40, W, 72, 24)) d.deco("Step", at, { fill: "blue", stroke: 1 });
    d.words("Actions", { x: X, y: y + 144, w: 420 }, `${actions}:`, { on: "light", size: 80, bold: true, role: "second" });
    d.words("Actions words", { x: 520, y: y + 148, w: RIGHT - 520 }, broken, { on: "light", size: 44 });
  },
  "L9-S06": (d, s) => {
    const [person, role] = split(s.on_screen[0]), [deadline, date] = split(s.on_screen[2]);
    c.sideBySide(d, [{ fill: "blue", w: 640, head: `${person}:`, items: [role, s.on_screen[1]] }, { fill: "navy", head: `${deadline}:`, items: [date] }], c.open(d, s, { design: "two-halves" }), { headSizes: [60, 56, 52], ladder: [40, 38, 36], most: 190 });
  },
  "L9-S08": (d, s) => {
    const top = c.open(d, s, { background: "light" }), y = 432;
    c.thoughts(d, s.on_screen.slice(0, 3).map((words, i) => ({ fill: ["navy", "blue", "navy"][i], words })), top, { foot: y, ladder: [48, 44, 42], widths: [400, 488, 392] });
    d.words("Follow these steps", { x: X, y: y + 48, w: W }, s.on_screen[3], { on: "light", size: 56, bold: true });
    c.route(d, { y: y + 160, size: 88 }, [1, 2, 3, 4, 5, 6].map(n => ({ mark: String(n) })), "Six steps in a row, numbered 1 to 6.");
  },
  "L9-S09": (d, s) => {
    const top = c.open(d, s, { room: STEPS_ROOM });
    building(d, top, [0, 1, 2]);
    c.numbered(d, s.on_screen, top, { ladder: [48, 44, 40] });
  },
  "L9-S10": (d, s) => {
    const top = c.open(d, s, { room: STEPS_ROOM });
    building(d, top, [3, 4, 5]);
    const widths = [392, 376, 512];
    bigSteps(d, top, s.on_screen.map((words, i) => `${i + 4}. ${words}`), ["blue", "navy", "light"].map((fill, i) => ({ x: widths.slice(0, i).reduce((a, b) => a + b, 0), w: widths[i], fill })), STAGE.h, { size: 144, name: 40 });
  },
  "L9-S11": (d, s) => {
    const top = c.open(d, s, { background: "light", room: STEPS_ROOM });
    c.marks(d, top, { count: 6, now: [], done: [0, 1, 2, 3, 4, 5], numbered: true, says: "All 6 steps are done." });
    const at = 520;
    d.field("Field", box(0, top, at, STAGE.h - top), "navy");
    d.words("Points", { x: X, y: top + 24, w: at - X - 56, h: STAGE.h - top - 48 }, s.on_screen, { on: "navy", ruled: true, ladder: [48, 44, 40], role: "body" });
    c.plan(d, box(at + 56, top + 56, RIGHT - at - 56, STAGE.h - top - 112), [{ label: "Action", full: true }, { label: "Owner", full: true }, { label: "Resources", full: true }, { label: "Date", full: true }], "A plan as a table: every action has an owner, resources and a date.");
  },
  "L9-S13": (d, s) => {
    // The label of each band stands in one column, and its words in the other.
    const top = c.open(d, s, { background: "light" }), y = 256, foot = 576, label = 256, at = X + label + 64;
    const [strategy, words] = split(s.on_screen[0]), [actions, list] = split(s.on_screen[1]);
    d.field("Strategy field", box(0, top, STAGE.w, y - top), "navy");
    d.words("Strategy", { x: X, y: top + 24, w: label, h: y - top - 48 }, `${strategy}:`, { on: "navy", size: 44, bold: true, valign: "middle", role: "body" });
    d.words("Strategy words", { x: at, y: top + 26, w: RIGHT - at, h: y - top - 52 }, words, { on: "navy", ladder: [40, 38, 36, 34, 32], valign: "middle" });
    const actionsNow = list.split(", ").map(word => word[0].toUpperCase() + word.slice(1));
    c.plan(d, box(X, y + 24, W, foot - y - 48), [{ label: actions }, { label: "Owner" }, { label: "Deadline" }, { label: "Resources" }], `Actions: ${list}. In the plan, the owner, the deadline and the resources of each action are still empty.`, { first: actionsNow, words: 30 });
    d.field("Question field", box(0, foot, STAGE.w, STAGE.h - foot), "blue");
    d.words("Who asks", { x: X, y: foot + 24, w: label, h: STAGE.h - foot - 48 }, "County services supervisor", { on: "blue", size: 32, valign: "middle" });
    d.words("Question", { x: at, y: foot + 24, w: RIGHT - at, h: STAGE.h - foot - 48 }, s.on_screen[2], { on: "blue", ladder: [44, 42], bold: true, valign: "middle" });
  },
  "L9-S15": (d, s) => {
    const top = c.open(d, s, { background: "light" }), at = 600;
    d.field("Field", box(at, top, STAGE.w - at, STAGE.h - top), "navy");
    d.words("Points", { x: at + 56, y: top + 24, w: RIGHT - at - 56, h: STAGE.h - top - 48 }, s.on_screen, { on: "navy", ruled: true, ladder: [44, 40, 38], role: "body" });
    c.plan(d, box(X, top + 56, at - X - 56, STAGE.h - top - 112), [{ label: "Action", full: true }, { label: "Owner" }, { label: "Deadline" }], "The plan again. Every action is written down, and the owner and the deadline of each one are missing.", { head: 28 });
  },
  "L9-S17": (d, s) => c.besidePhoto(d, s, PHOTOS.planner, s.on_screen, { side: "right", w: 592, ladder: [40, 38, 36], same: true }),

  // ----- Lesson 10 -----
  "L10-S02": (d, s) => c.besidePhoto(d, s, PHOTOS.reading, s.on_screen, { w: 608, same: true }),
  "L10-S04": (d, s) => {
    // The first two points as a conversation: two speech bubbles that face each other. The last one is what it adds up to.
    const top = c.open(d, s, { background: "light" }), foot = 560;
    s.on_screen.slice(0, 2).forEach((words, i) => {
      const at = box(i ? 440 : X, top + 32 + i * 200, 760, 176), on = i ? "white" : "navy";
      d.field(`Speech bubble ${i + 1}`, at, on, { shape: "rounded" });
      // One square corner makes it a speech bubble: at the foot, on its speaker's side.
      d.deco(`Speech bubble ${i + 1} corner`, box(i ? at.x + at.w - 40 : at.x, at.y + at.h - 40, 40, 40), { fill: on, stroke: 1 });
      d.words(`Point ${i + 1}`, { x: at.x + 56, y: at.y + 24, w: at.w - 112, h: at.h - 48 }, words, { on, size: 44, bold: true, valign: "middle", role: i ? "second" : "body" });
    });
    d.field("Field", box(0, foot, STAGE.w, STAGE.h - foot), "blue");
    d.words("Point 3", { x: X, y: foot + 24, w: W, h: STAGE.h - foot - 48 }, s.on_screen[2], { on: "blue", ladder: [60, 56, 52], bold: true, valign: "middle" });
  },
  "L10-S05": (d, s) => {
    const top = cover(d, s, 0);
    c.keyAndRest(d, top, s.on_screen[0], s.on_screen.slice(1), { fill: "light", rest: "light", w: 520, keySizes: [64, 60, 56], ladder: [40, 38, 36] });
    c.line(d, box(519, top + 48, 3, STAGE.h - top - 96), "blue");
  },
  "L10-S06": (d, s) => c.bands(d, s.on_screen, cover(d, s, 1), { fills: ["light", "navy", "blue"], ladder: [48, 44, 40] }),
  "L10-S07": (d, s) => {
    const top = cover(d, s, 2), y = 440;
    d.words("Formal paths", { x: X, y: top + 24, w: W, h: y - top - 48 }, s.on_screen[0], { on: "light", ladder: [64, 60, 56], bold: true, valign: "middle", role: "body" });
    c.thoughts(d, s.on_screen.slice(1).map((words, i) => ({ fill: i ? "blue" : "navy", words })), y, { ladder: [48, 44, 40] });
  },
  "L10-S09": (d, s) => {
    const top = c.open(d, s, { background: "light" }), y = 440;
    c.thoughts(d, s.on_screen.map((words, i) => ({ fill: ["navy", "blue", "navy"][i], words })), top, { foot: y, ladder: [48, 44, 40] });
    aligning(d, y + 56);
  },
  "L10-S10": (d, s) => {
    const top = c.open(d, s, { design: "two-halves", room: c.marksRoom(5) });
    meeting(d, top, [0, 1]);
    [0, 1].forEach(i => {
      const [n, name] = s.on_screen[i * 2].split(/\. /), on = i ? "blue" : "navy", room = c.inside(box(i * 640, top, 640, STAGE.h - top));
      d.field(`Step ${n} field`, box(i * 640, top, 640, STAGE.h - top), on);
      d.words(`Step ${n}`, { x: room.x, y: top + 40, w: 200 }, strong(n), { on, size: 176, role: i ? "second" : "body" });
      d.words(`Step ${n} name`, { x: room.x, y: top + 272, w: room.w }, [strong(name), s.on_screen[i * 2 + 1]], { on, size: 44 });
    });
  },
  "L10-S11": (d, s) => {
    const top = c.open(d, s, { room: c.marksRoom(5) });
    meeting(d, top, [2, 3]);
    const h = (STAGE.h - top) / 2;
    [0, 1].forEach(i => {
      const [n, name] = s.on_screen[i * 2].split(/\. /), on = i ? "light" : "navy", y = top + i * h;
      d.field(`Step ${n} field`, box(0, y, STAGE.w, h), on);
      d.words(`Step ${n}`, { x: X, y: y + 24, w: 176, h: h - 48 }, strong(n), { on, size: 208, valign: "middle", role: i ? "second" : "body" });
      d.words(`Step ${n} name`, { x: 304, y: y + 24, w: RIGHT - 304, h: h - 48 }, [strong(name), s.on_screen[i * 2 + 1]], { on, size: 48, valign: "middle" });
    });
  },
  "L10-S12": (d, s) => {
    const top = c.open(d, s, { design: "two-halves", room: c.marksRoom(5) });
    meeting(d, top, [4]);
    const [n, name] = s.on_screen[0].split(/\. /), at = 720;
    d.field("Step 5 field", box(0, top, at, STAGE.h - top), "blue");
    d.words("Step 5", { x: X, y: top + 40, w: 200 }, strong(n), { on: "blue", size: 176, role: "body" });
    d.words("Step 5 name", { x: X, y: top + 272, w: at - X - 56 }, [strong(name), s.on_screen[1]], { on: "blue", size: 48 });
    d.field("Confirm field", box(at, top, STAGE.w - at, STAGE.h - top), "light");
    d.words("Confirm", { x: at + 56, y: top + 48, w: RIGHT - at - 56, h: STAGE.h - top - 88 }, [strong(s.on_screen[2]), s.on_screen[3]], { on: "light", ladder: [56, 52, 48], valign: "middle", role: "second" });
  },
  "L10-S14": (d, s) => {
    // Three weeks, drawn to scale before the approval.
    const top = c.open(d, s, { background: "light" }), y = 352;
    d.words("Who meets", { x: X, y: top + 32, w: W }, s.on_screen[0], { on: "light", size: 42, bold: true, role: "body" });
    d.described("Three weeks", box(X, y - 136, W, 88), "Three equal blocks in a row, one for each week, and then a solid block marked “Approval”.");
    const blocks = across(4, X, y - 136, W, 88, 12);
    blocks.slice(0, 3).forEach((at, i) => d.mark(`Week ${i + 1}`, at, `Week ${i + 1}`, { shape: "rectangle", fill: "white", size: 32 }));
    d.mark("Approval", blocks[3], strong("Approval"), { shape: "rectangle", fill: "navy", size: 32 });
    c.thoughts(d, s.on_screen.slice(1).map((text, i) => ({ fill: i ? "blue" : "navy", head: split(text)[0], words: split(text)[1] })), y, { ladder: [52, 48, 44, 40], valign: "top" });
  },
  "L10-S17": (d, s) => align(d, c.besidePhoto(d, s, PHOTOS["10b"], s.on_screen, { w: 576, same: true, room: c.marksRoom(3) }), 1),
  "L10-S18": (d, s) => align(d, c.keyPoint(d, s, s.on_screen[0], s.on_screen.slice(1), { w: 600, fill: "blue", ladder: [44, 40, 38], room: c.marksRoom(3) }), 2),
  "L10-S19": (d, s) => {
    const top = c.open(d, s, { room: c.marksRoom(3) });
    align(d, top, 3);
    c.thoughts(d, s.on_screen.map((words, i) => ({ fill: ["navy", "blue", "light", "navy"][i], words })), top, { cols: 2, ladder: [48, 44, 40] });
  },

  // ----- Lesson 11 -----
  "L11-S02": (d, s) => c.besidePhoto(d, s, PHOTOS.notes, s.on_screen, { w: 560, same: true }),
  "L11-S04": (d, s) => {
    // The four questions on one line, the fifth under them, and then what the answers lead to.
    const top = c.open(d, s, { background: "light" }), y = [280, 432], size = 46, asks = s.on_screen[0].split(" ");
    d.field("Questions field", box(0, top, STAGE.w, y[0] - top), "navy");
    const widths = asks.map(word => Math.ceil(textWidth(word, size, 700) * 1.02) + 4), gap = (W - widths.reduce((a, b) => a + b, 0)) / (asks.length - 1);
    let x = X;
    asks.forEach((word, i) => {
      d.mark(word, box(x, (top + y[0]) / 2 - 40, widths[i], 80), strong(word), { shape: "rectangle", fill: "navy", size, read: true });
      x += widths[i];
      if (i < asks.length - 1) c.line(d, box(Math.round(x + gap / 2), top + 56, 1, y[0] - top - 112), "line");
      x += gap;
    });
    d.field("Data field", box(0, y[0], STAGE.w, y[1] - y[0]), "blue");
    d.words("Data", { x: X, y: y[0], w: W, h: y[1] - y[0] }, s.on_screen[1], { on: "blue", ladder: [48, 46, 44], bold: true, valign: "middle", role: "second" });
    c.columns(d, s.on_screen.slice(2), y[1], { fill: "light", ladder: [52, 48, 44], bold: true, y: 56 });
  },
  "L11-S05": (d, s) => c.menu(d, s, ["Funded?", "Staffed?", "Enforceable?", "Data, reporting and engagement?", "If any answer is no?"], ["l11s06sl", "l11s07sl", "l11s08sl", "l11s09sl", "l11s10sl"], { lead: s.on_screen }),
  "L11-S06": (d, s) => {
    // Money that is there is solid; money that is only hoped for is an outline.
    const top = c.open(d, s, { background: "light", room: c.marksRoom(5) });
    area(d, top, 1);
    const at = 600, half = top + (STAGE.h - top) / 2, x = at + 56, w = RIGHT - x, tall = 64;
    d.field("Field", box(0, top, at, STAGE.h - top), "navy");
    d.words("Budget", { x: X, y: top + 24, w: at - X - 56, h: STAGE.h - top - 48 }, s.on_screen[0], { on: "navy", ladder: [64, 60, 56], bold: true, valign: "middle", role: "body" });
    d.described("Hoped for", box(x, top + 48, w, tall), "A bar drawn only as a dashed outline: money that is hoped for.");
    d.deco("Hoped for", box(x, top + 48, w, tall), { outline: "navy", stroke: 5, dashed: true });
    d.words("Hopes", { x, y: top + 48 + tall + 24, w }, s.on_screen[1], { on: "light", size: 44, bold: true, role: "second" });
    d.field("Money field", box(at, half, STAGE.w - at, STAGE.h - half), "blue");
    d.described("Money", box(x, half + 48, w, tall), "A solid bar in two parts, one for now and one for the future.");
    for (const bar of across(2, x, half + 48, w, tall, 12)) d.deco("Money", bar, { fill: "white", stroke: 1 });
    d.words("Money now", { x, y: half + 48 + tall + 24, w }, s.on_screen[2], { on: "blue", size: 44, bold: true });
  },
  "L11-S07": (d, s) => {
    // Four actions, each with the person who does it; under one of them no one stands yet.
    const top = c.open(d, s, { background: "light", room: c.marksRoom(5) });
    area(d, top, 2);
    const edge = 392, w = 164;
    d.described("Actions and people", box(X, top + 32, W, edge - top - 32), "Four bars for four actions. A person stands under each of three. Under the last one is only a dashed outline: that role is still empty.");
    across(4, X, top + 32, W, 40, 24).forEach((at, i) => {
      d.deco("Action", at, { fill: "navy", stroke: 1 });
      c.behind(d, at.x + at.w / 2, edge, w, { missing: i === 3 });
    });
    d.field("Field", box(0, edge, STAGE.w, STAGE.h - edge), "navy");
    c.columns(d, s.on_screen, edge, { ladder: [44, 42, 40, 38] });
  },
  "L11-S08": (d, s) => {
    const top = c.open(d, s, { room: c.marksRoom(5) });
    area(d, top, 3);
    c.bands(d, s.on_screen, top, { fills: ["navy", "light", "blue"], ladder: [56, 52, 48] });
  },
  "L11-S09": (d, s) => {
    const top = c.open(d, s, { design: "key-point", room: c.marksRoom(5) });
    area(d, top, 4);
    c.keyAndRest(d, top, s.on_screen[3], s.on_screen.slice(0, 3), { side: "right", w: 600, ladder: [44, 40, 38], keyLast: true });
  },
  "L11-S10": (d, s) => {
    const top = c.open(d, s, { room: c.marksRoom(5) }), y = top + 232;
    area(d, top, 5);
    d.field("Field", box(0, top, STAGE.w, y - top), "navy");
    d.words("First", { x: X, y: top + 24, w: W, h: y - top - 48 }, s.on_screen[0], { on: "navy", ladder: [72, 68, 64, 60], bold: true, valign: "middle", role: "body" });
    c.thoughts(d, s.on_screen.slice(1).map((words, i) => ({ fill: i ? "light" : "blue", words })), y, { ladder: [52, 48] });
  },
  "L11-S12": (d, s) => {
    const top = c.open(d, s, { design: "key-point" }), at = 560;
    d.field("Field", box(0, top, at, STAGE.h - top), "navy");
    d.words("Five steps", { x: X, y: top + 24, w: at - X - 40, h: STAGE.h - top - 48 }, s.on_screen[0], { on: "navy", ladder: [80, 76, 72, 68, 64], bold: true, valign: "middle", role: "body" });
    d.field("Steps field", box(at, top, STAGE.w - at, STAGE.h - top), "light");
    d.words("The steps", { x: at + 56, y: top + 24, w: RIGHT - at - 56, h: STAGE.h - top - 48 }, ["Review funding and staffing", "Identify ongoing data needs", "Check for gaps", "Decide how to address gaps", "Document and act"], { on: "light", style: "numbered", ruled: true, size: 40, role: "second" });
  },
  "L11-S13": (d, s) => {
    // The review as a sheet: for each action, whether the money and the person are there.
    const top = c.open(d, s, { background: "light", room: c.marksRoom(5) }), at = 640;
    lasting(d, top, 1);
    d.field("Field", box(at, top, STAGE.w - at, STAGE.h - top), "navy");
    d.words("Points", { x: at + 56, y: top + 24, w: RIGHT - at - 56, h: STAGE.h - top - 48 }, s.on_screen, { on: "navy", ruled: true, ladder: [48, 44, 40], role: "body" });
    c.plan(d, box(X, top + 56, at - X - 56, STAGE.h - top - 112), [{ label: "Action", full: true }, { label: "Funding", full: [true, true, false, true] }, { label: "Staff", full: [true, false, true, true] }], "A plan as a table. Every action is written down. The funding of one action and the staff of another are missing.");
  },
  "L11-S14": (d, s) => lasting(d, c.besidePhoto(d, s, PHOTOS["one page"], s.on_screen, { w: 520, fill: "light", bold: true, ladder: [48, 44, 40], same: true, room: c.marksRoom(5) }), 2),
  "L11-S15": (d, s) => {
    // Each gap is drawn as one: a dashed box with nothing in it but its name.
    const top = c.open(d, s, { background: "light", room: c.marksRoom(5) }), at = 752;
    lasting(d, top, 3);
    const gap = 24, h = (STAGE.h - top - 80 - gap * 2) / 3;
    s.on_screen.slice(0, 3).forEach((words, i) => {
      const y = top + 40 + i * (h + gap);
      d.deco("Gap", box(X, y, at - X - 56, h), { outline: "navy", stroke: 5, dashed: true });
      d.words(`Gap ${i + 1}`, { x: X + 40, y: y + 12, w: at - X - 56 - 80, h: h - 24 }, words, { on: "light", size: 44, bold: true, valign: "middle", role: i ? undefined : "body" });
    });
    d.field("Field", box(at, top, STAGE.w - at, STAGE.h - top), "navy");
    d.words("Be honest", { x: at + 56, y: top + 24, w: RIGHT - at - 56, h: STAGE.h - top - 48 }, s.on_screen[3], { on: "navy", ladder: [52, 48], bold: true, valign: "middle", role: "second" });
  },
  "L11-S16": (d, s) => {
    const top = c.open(d, s, { room: c.marksRoom(5) }), foot = 536;
    lasting(d, top, 4);
    c.thoughts(d, s.on_screen.slice(0, 3).map((words, i) => ({ fill: ["navy", "blue", "navy"][i], words })), top, { foot, ladder: [56, 52, 48], widths: [408, 392, 480] });
    d.field("Field", box(0, foot, STAGE.w, STAGE.h - foot), "light");
    d.words("Every gap", { x: X, y: foot + 24, w: W, h: STAGE.h - foot - 48 }, s.on_screen[3], { on: "light", ladder: [50, 48, 46], bold: true, valign: "middle" });
  },
  "L11-S17": (d, s) => {
    // The sheet of the first step again: the two gaps it found are filled in.
    const top = c.open(d, s, { background: "light", room: c.marksRoom(5) }), at = 640;
    lasting(d, top, 5);
    d.field("Field", box(at, top, STAGE.w - at, STAGE.h - top), "navy");
    d.words("Points", { x: at + 56, y: top + 24, w: RIGHT - at - 56, h: STAGE.h - top - 48 }, s.on_screen, { on: "navy", ruled: true, ladder: [48, 44, 40], role: "body" });
    c.plan(d, box(X, top + 56, at - X - 56, STAGE.h - top - 112), [{ label: "Action", full: true }, { label: "Funding", full: [true, true, "now", true] }, { label: "Staff", full: [true, "now", true, true] }], "The plan again. The two gaps are filled in: every action has its funding and its staff.");
  },
  "L11-S18": (d, s) => {
    const top = c.open(d, s, { background: "light", room: c.marksRoom(5) });
    c.marks(d, top, { count: 5, now: [], done: [0, 1, 2, 3, 4], numbered: true, says: "All 5 steps are done." });
    c.keyAndRest(d, top, s.on_screen[3], s.on_screen.slice(0, 3), { side: "right", w: 680, fill: "light", rest: "navy", keySizes: [60, 56], ladder: [52, 48, 44], keyLast: true });
  },
  "L11-S20": (d, s) => c.besidePhoto(d, s, PHOTOS["11b"], s.on_screen, { side: "right", w: 600, same: true }),
  "L11-S22": (d, s) => c.bands(d, s.on_screen, c.open(d, s), { fills: ["navy", "light", "blue"], ladder: [52, 48] }),

  // ----- Lesson 12 -----
  "L12-S02": (d, s) => c.besidePhoto(d, s, PHOTOS.leaflet, s.on_screen, { w: 576, same: true }),
  "L12-S04": (d, s) => {
    const top = c.open(d, s, { design: "key-point" });
    c.keyAndRest(d, top, s.on_screen[3], s.on_screen.slice(0, 3), { side: "right", w: 624, ladder: [44, 40, 38], keyLast: true });
  },
  "L12-S05": (d, s) => bigSteps(d, c.open(d, s, { design: "two-halves" }), s.on_screen.map((words, i) => `${i + 1}. ${words}`), [{ x: 0, w: 640, fill: "navy" }, { x: 640, w: 640, fill: "blue" }]),
  "L12-S06": (d, s) => c.numbered(d, s.on_screen, c.open(d, s), { start: 3, fills: ["blue", "light"], ladder: [64, 60, 56], number: 208 }),
  "L12-S07": (d, s) => c.thoughts(d, s.on_screen.map((words, i) => ({ fill: ["navy", "blue", "light"][i], words })), c.open(d, s), { ladder: [56], widths: [448, 424, 408] }),
  "L12-S08": (d, s) => {
    // A count, drawn as one: forty of the same thing.
    const top = c.open(d, s, { design: "key-point", background: "light", room: c.marksRoom(3) }), at = 704;
    evaluation(d, top, 1);
    d.field("Field", box(0, top, at, STAGE.h - top), "navy");
    d.words("Quantity", { x: X, y: top + 72, w: at - X - 32 }, s.on_screen[0], { on: "navy", size: 120, bold: true, role: "body" });
    const size = 34, step = 53, y = top + 296;
    d.described("A count", box(X, y, step * 9 + size, step * 3 + size), "Forty small squares in four rows of ten: a count.");
    for (let i = 0; i < 40; i++) d.deco("One of forty", box(X + (i % 10) * step, y + Math.floor(i / 10) * step, size, size), { fill: "white", stroke: 1 });
    d.words("Points", { x: at + 56, y: top + 24, w: RIGHT - at - 56, h: STAGE.h - top - 48 }, s.on_screen.slice(1), { on: "light", ruled: true, ladder: [44, 40, 38], role: "second" });
  },
  "L12-S09": (d, s) => {
    const top = c.open(d, s, { design: "key-point", room: c.marksRoom(3) }), at = 640;
    evaluation(d, top, 2);
    c.photo(d, box(0, top, at, STAGE.h - top), PHOTOS["10c"], { at: 0.72, same: true });
    d.field("Field", box(at, top, STAGE.w - at, STAGE.h - top), "navy");
    d.words("Quality", { x: at + 56, y: top + 32, w: RIGHT - at - 56 }, s.on_screen[0], { on: "navy", size: 120, bold: true, role: "body" });
    d.words("Points", { x: at + 56, y: top + 200, w: RIGHT - at - 56, h: STAGE.h - top - 224 }, s.on_screen.slice(1), { on: "navy", ruled: true, ladder: [44, 40, 38], role: "second" });
  },
  "L12-S10": (d, s) => {
    const top = c.open(d, s, { design: "key-point", room: c.marksRoom(3) }), y = 408;
    evaluation(d, top, 3);
    d.field("Field", box(0, top, STAGE.w, y - top), "navy");
    d.words("The test", { x: X, y: top + 24, w: W, h: y - top - 48 }, s.on_screen[0], { on: "navy", ladder: [128, 120, 112, 104], bold: true, valign: "middle", role: "body" });
    c.thoughts(d, s.on_screen.slice(1).map((words, i) => ({ fill: i ? "light" : "blue", words })), y, { ladder: [56, 52, 48], widths: [704, 576] });
  },
  "L12-S11": (d, s) => c.besidePhoto(d, s, PHOTOS["12b"], s.on_screen.map(c.labelled).flat().reduce((rows, words, i) => (i % 2 ? [...rows.slice(0, -1), { ...rows.at(-1), rest: words }] : [...rows, { head: words }]), []).map(row => `${row.head} ${row.rest}`), { side: "right", w: 560, ladder: [40, 38, 36], same: true }),
  "L12-S12": (d, s) => c.statement(d, s, { equal: true, sizes: [112] }),
  "L12-S14": (d, s) => {
    // What was suggested, and what the team wrote instead: three dates on a line, each as far along it as it is away.
    const top = c.open(d, s, { background: "light" }), field = 304, line = 368, disc = 48;
    const [suggested, quote] = split(s.on_screen[0]);
    d.words("Suggested", { x: X, y: top, w: 232, h: field - top }, `${suggested}:`, { on: "light", size: 40, bold: true, valign: "middle", role: "body" });
    const bubble = box(328, top + 32, RIGHT - 328, field - top - 64);
    d.field("Speech bubble", bubble, "white", { shape: "rounded" });
    d.deco("Speech bubble corner", box(bubble.x, bubble.y + bubble.h - 40, 40, 40), { fill: "white", stroke: 1 });
    d.words("What was said", { x: bubble.x + 48, y: bubble.y + 24, w: bubble.w - 96, h: bubble.h - 48 }, quote, { on: "white", ladder: [56, 52, 48], valign: "middle", role: "second" });
    d.field("Field", box(0, field, STAGE.w, STAGE.h - field), "navy");
    const starts = [X, 432, 904], widths = [312, 408, RIGHT - 904];
    d.described("Dates", box(X, line - disc / 2, W, disc), "Three dates on one line. December and January are close together, and next fall is much further along.");
    c.line(d, box(X + disc / 2, line - 3, STAGE.w - X - disc / 2, 6), "white");
    starts.forEach(x => d.deco("Date", box(x, line - disc / 2, disc, disc), { shape: "circle", fill: "white" }));
    s.on_screen.slice(1).map(split).forEach(([when, what], i) => {
      d.words(`Date ${i + 1}`, { x: starts[i], y: 424, w: widths[i] }, `${when}:`, { on: "navy", size: 48, bold: true });
      d.words(`What happens ${i + 1}`, { x: starts[i], y: 516, w: widths[i] }, what, { on: "navy", size: 36 });
    });
  },
  "L12-S17": (d, s) => c.bands(d, s.on_screen, c.open(d, s), { ladder: [56, 52, 48] }),

  // ----- Lesson 13 -----
  "L13-S02": (d, s) => c.besidePhoto(d, s, PHOTOS["going over"], s.on_screen, { w: 576, same: true }),
  "L13-S04": (d, s) => {
    // The page someone else will read, with its three parts. What is not known yet is written down as an open line.
    const top = c.open(d, s, { background: "light" }), at = 720;
    d.field("Field", box(0, top, at, STAGE.h - top), "navy");
    d.words("Points", { x: X, y: top + 24, w: at - X - 56, h: STAGE.h - top - 48 }, s.on_screen, { on: "navy", ruled: true, ladder: [44, 40, 38], role: "body" });
    const page = box(at + 64, top + 40, RIGHT - at - 32, STAGE.h - top - 80), x = page.x + 40, w = page.w - 80;
    d.described("Your conclusion", page, "One page headed “Your conclusion”, in three parts: results, uncertainties and next steps. The lines under uncertainties are dashed.");
    d.field("Page", page, "white");
    d.deco("Page edge", box(page.x, page.y, page.w, 14), { fill: "blue", stroke: 1 });
    d.text("Your conclusion", box(x, page.y + 40, w, 54), strong("Your conclusion"), { size: 40, skip: true });
    ["Results", "Uncertainties", "Next steps"].forEach((label, i) => {
      const y = page.y + 122 + i * 134;
      d.text(label, box(x, y, w, 40), strong(label), { size: 28, skip: true });
      [w, w * 0.7].forEach((wide, n) => d.deco("Written line", box(x, y + 50 + n * 34, wide, 18), i === 1 ? { outline: "blue", stroke: 3, dashed: true } : { fill: "blue", stroke: 1 }));
    });
  },
  "L13-S05": (d, s) => c.bands(d, s.on_screen, c.open(d, s), { fills: ["navy", "blue", "light", "navy"], ladder: [52, 48, 44] }),
  "L13-S07": (d, s) => {
    const top = c.open(d, s, { room: STEPS_ROOM });
    together(d, top, [0, 1, 2]);
    const widths = [464, 360, 456];
    bigSteps(d, top, s.on_screen.map((words, i) => `${i + 1}. ${words}`), ["navy", "blue", "light"].map((fill, i) => ({ x: widths.slice(0, i).reduce((a, b) => a + b, 0), w: widths[i], fill })), STAGE.h, { size: 208, name: 40 });
  },
  "L13-S08": (d, s) => {
    const top = c.open(d, s, { background: "light", room: STEPS_ROOM }), at = 832;
    together(d, top, [3, 4, 5]);
    c.numbered(d, s.on_screen.slice(0, 3), top, { start: 4, w: at, fills: ["blue", "navy", "blue"], ladder: [40] });
    d.words("Ready", { x: at + 48, y: top + 24, w: RIGHT - at - 48, h: STAGE.h - top - 48 }, s.on_screen[3], { on: "light", ladder: [52, 48, 44], bold: true, valign: "middle" });
  },
  "L13-S09": (d, s) => repair(d, c.besidePhoto(d, s, PHOTOS["13b"], s.on_screen, { side: "right", w: 584, style: "numbered", ladder: [48, 44, 40], same: true, room: STEPS_ROOM }), [0, 1, 2]),
  "L13-S10": (d, s) => {
    const top = c.open(d, s, { room: STEPS_ROOM });
    repair(d, top, [3, 4, 5]);
    c.numbered(d, s.on_screen, top, { start: 4, ladder: [52, 48, 44] });
  },
  "L13-S12": (d, s) => {
    // The conclusion in three rows. The risk is still open, so its row is only an outline.
    const top = c.open(d, s, { background: "light" }), h = (STAGE.h - top) / 3;
    const [decision, risk, review] = s.on_screen;
    c.stacked(d, [{ fill: "navy", head: "Decision:", words: decision }, { fill: "light", head: `${split(risk)[0]}:`, words: split(risk)[1] }, { fill: "blue", head: "Next review:", words: review }], top, { headW: 336, headSizes: [52, 48], ladder: [48, 44, 40] });
    d.deco("Still open", box(24, top + h + 24, STAGE.w - 48, h - 48), { outline: "navy", stroke: 5, dashed: true });
  },
  "L13-S15": (d, s) => c.bands(d, s.on_screen, c.open(d, s), { fills: ["blue", "navy", "light"], ladder: [52, 48] }),

  // ----- Lesson 14 -----
  "L14-S02": (d, s) => {
    // One example goes through all of it: preparation and the six steps on one line.
    const top = c.open(d, s, { background: "light" }), edge = top + 216, size = 104, pill = 288, y = top + 56;
    const gap = (W - pill - size * 6) / 6;
    d.described("The Toolkit", box(X, y, W, size), "Preparation and steps 1 to 6 in a row, joined by one line.");
    c.line(d, box(X + pill, y + size / 2 - 3, W - pill - size, 6), "navy");
    d.mark("Preparation", box(X, y, pill, size), strong("Preparation"), { shape: "rounded", fill: "navy", size: 38 });
    for (let i = 0; i < 6; i++) d.mark(`Step ${i + 1}`, box(X + pill + gap + i * (size + gap), y, size, size), strong(String(i + 1)), { fill: "navy", size: 48 });
    d.field("Field", box(0, edge, STAGE.w, STAGE.h - edge), "navy");
    c.columns(d, s.on_screen, edge, { ladder: [48, 44, 42, 40], y: 56 });
  },
  "L14-S04": (d, s) => {
    const top = c.open(d, s), at = 680, w = (STAGE.w - at) / 3, h = (STAGE.h - top) / 2;
    d.field("Field", box(0, top, at, STAGE.h - top), "navy");
    d.words("Points", { x: X, y: top + 24, w: at - X - 56, h: STAGE.h - top - 48 }, s.on_screen, { on: "navy", ruled: true, ladder: [44, 40, 38], role: "body" });
    d.described("Six questions", box(at, top, STAGE.w - at, STAGE.h - top), "Six fields, numbered 1 to 6: one for each question.");
    for (let i = 0; i < 6; i++) {
      const place = box(at + (i % 3) * w, top + Math.floor(i / 3) * h, w, h), on = i % 2 ? "light" : "blue";
      d.field(`Question ${i + 1}`, place, on);
      d.words(`Number ${i + 1}`, { x: place.x + 48, y: place.y + 24, w: w - 96, h: h - 48 }, strong(String(i + 1)), { on, size: 144, align: "center", valign: "middle", skip: true });
    }
  },
  "L14-S12": (d, s) => c.underPhoto(d, s, PHOTOS["14b"], s.on_screen, { h: 412, first: true, ladder: [40, 38, 36, 34, 32], alt: "Three colleagues laugh together outside in the snow." }),
  "L14-S14": (d, s) => {
    const top = c.open(d, s, { background: "light" }), at = 720, foot = 536, h = STAGE.h - top - 56, w = h * SHEET[0].width / SHEET[0].height;
    d.field("Field", box(0, top, at, foot - top), "navy");
    d.words("Sheet name", { x: X, y: top + 48, w: at - X - 56 }, s.on_screen[0], { on: "navy", size: 52, bold: true, role: "body" });
    d.words("File kind", { x: X, y: top + 48 + 212, w: at - X - 56 }, s.on_screen[1], { on: "navy", size: 40 });
    d.words("File name", { x: X, y: top + 48 + 212 + 80, w: at - X - 32 }, "Equity-Analysis-Planning-Sheet.docx", { on: "navy", size: 30 });
    d.field("How to get it field", box(0, foot, at, STAGE.h - foot), "blue");
    d.words("How to get it", { x: X, y: foot + 16, w: at - X - 56, h: STAGE.h - foot - 32 }, getIt("Planning sheet (Word)"), { on: "blue", size: 30, valign: "middle", role: "second" });
    d.picture("First page", box(at + (STAGE.w - at - w) / 2, top + 28, w, h), SHEET[0].id, { alt: SHEET[0].alt, role: "picture" });
  },
  "L14-S15": (d, s) => {
    // The same file as a PDF, with all of its pages.
    const top = c.open(d, s, { background: "light" }), foot = 456, at = 688, tall = 296;
    across(4, X, top + 24, W, tall, 40).forEach((place, i) => d.picture(`Page ${i + 1}`, box(place.x + (place.w - tall * SHEET[i].width / SHEET[i].height) * (i / 3), place.y, tall * SHEET[i].width / SHEET[i].height, tall), SHEET[i].id, { alt: SHEET[i].alt, role: i ? undefined : "picture" }));
    d.field("Field", box(0, foot, at, STAGE.h - foot), "navy");
    d.words("Sheet name", { x: X, y: foot + 28, w: at - X - 40 }, s.on_screen[0], { on: "navy", size: 36, bold: true, role: "body" });
    d.words("File kind", { x: X, y: foot + 28 + 112, w: at - X - 40 }, [s.on_screen[1], "Equity-Analysis-Planning-Sheet.pdf"], { on: "navy", size: 28 });
    d.field("How to get it field", box(at, foot, STAGE.w - at, STAGE.h - foot), "blue");
    d.words("How to get it", { x: at + 56, y: foot + 24, w: RIGHT - at - 56, h: STAGE.h - foot - 48 }, getIt("Planning sheet (PDF)"), { on: "blue", size: 30, valign: "middle", role: "second" });
  },
  "L14-S16": (d, s) => {
    const top = c.open(d, s, { design: "words-on-navy" });
    d.field("Field", box(0, top, STAGE.w, STAGE.h - top), "navy");
    let runs = [{ text: s.on_screen[0] }];
    for (const [words, href] of [["incompetech.com", "https://incompetech.com/"], ["creativecommons.org/licenses/by/4.0", "https://creativecommons.org/licenses/by/4.0/"]]) {
      runs = runs.flatMap(run => {
        if (run.href || !run.text.includes(words)) return [run];
        const [before, after] = run.text.split(words);
        return [...(before ? [{ text: before }] : []), { text: words, href }, ...(after ? [{ text: after }] : [])];
      });
    }
    d.words("Credit", { x: X, y: top + 24, w: 1000, h: STAGE.h - top - 48 }, [{ style: "body", runs }], { on: "navy", size: 44, valign: "middle", role: "body" });
  },
};

/** The four questions of the preparation section. */
const question = (d, barH, n) => c.marks(d, barH, { count: 4, now: [n - 1], says: `Question ${n} of 4.` });

/** The four patterns of an analysis that looks finished and changes nothing. */
const pattern = (d, barH, n) => c.marks(d, barH, { count: 4, now: [n - 1], says: `Pattern ${n} of 4.` });

/** Steps by their numbers: each number as tall as a third of the slide, on its own field, with the step's name under it. */
function bigSteps(d, top, items, fields, foot = STAGE.h, { size = foot === STAGE.h ? 240 : 160, name: nameSize = foot === STAGE.h ? 52 : 40 } = {}) {
  const parts = items.map(text => text.split(/\. /));
  fields.forEach((field, i) => {
    const [n, name] = parts[i];
    const room = c.inside(box(field.x, top, field.w, foot - top));
    d.field(`Step ${n} field`, box(field.x, top, field.w, foot - top), field.fill);
    d.words(`Step ${n}`, { x: room.x, y: top + 40, w: 200 }, strong(n), { on: field.fill, size, role: i ? "second" : "body" });
    d.words(`Step ${n} name`, { x: room.x, y: top + 40 + size * 1.08 + 40, w: room.w }, name, { on: field.fill, size: nameSize, bold: true });
  });
}

/** The four things step 2 requires, the three slides on small numbers, and the five parts of the closing walk. */
const requirement = (d, barH, n) => c.marks(d, barH, { count: 4, now: [n - 1], says: `Requirement ${n} of 4.` });
const small = (d, barH, n) => c.marks(d, barH, { count: 3, now: [n - 1], says: `Small numbers, ${n} of 3.` });
const part = (d, barH, now) => c.marks(d, barH, { count: 5, now, says: `${now.length > 1 ? "Parts" : "Part"} ${now.map(i => i + 1).join(" and ")} of 5: break apart, story, success, privacy, barrier.` });
/** The three kinds of evidence, as tabs. Returns where the open one's field starts. */
function evidence(d, s, now) {
  const top = c.open(d, s, { background: "light" });
  return c.tabs(d, top, ["Numbers", "Experience", "Causes"], now);
}
/** The three points to prepare, the three formal paths and the three tips of lesson 6. */
const ready = (d, barH, n) => c.marks(d, barH, { count: 3, now: [n - 1], done: Array.from({ length: n - 1 }, (_, i) => i), numbered: true, says: `Point ${n} of 3.` });
function formal(d, s, now) {
  const top = c.open(d, s, { background: "light" });
  return c.tabs(d, top, ["Tribal Consultation", "Civil Rights", "Labor Relations"], now);
}
const tip = (d, barH, n) => c.marks(d, barH, { count: 3, now: [n - 1], says: `Tip ${n} of 3.` });

/** Two speech bubbles, one answering the other. */
function speech(d, x, y) {
  d.deco("Speech bubble", box(x, y, 232, 112), { shape: "rounded", fill: "white" });
  d.deco("Speech bubble", box(x + 88, y + 136, 232, 112), { shape: "rounded", fill: "light" });
}

/** A gap with lines down to what is behind it: a documented cause, solid, and an assumption, dashed. */
function roots(d, x, y, w, { h = 280, labels } = {}) {
  const boxH = labels ? 92 : Math.round(h * 0.3), half = (w - 32) / 2, mid = y + h / 2;
  const at = [box(x + w / 4, y, w / 2, boxH), box(x, y + h - boxH, half, boxH), box(x + half + 32, y + h - boxH, half, boxH)];
  const looks = [{ fill: "navy" }, { fill: "blue" }, { outline: "navy", stroke: 5, dashed: true }];
  c.line(d, box(x + w / 2 - 3, y + boxH, 6, mid - y - boxH), "navy");
  c.line(d, box(x + half / 2 - 3, mid - 3, w - half + 6, 6), "navy");
  for (const place of at.slice(1)) c.line(d, box(place.x + place.w / 2 - 3, mid, 6, place.y - mid), "navy");
  at.forEach((place, i) => (labels ? d.mark(labels[i], place, strong(labels[i]), { shape: "rectangle", size: 30, ...looks[i] }) : d.deco("Part of the drawing", place, looks[i])));
}

/** The five questions of step 4, its four guiding questions, and the three tips at the end of lesson 7. */
const five = (d, barH, n) => c.marks(d, barH, { count: 5, now: [n - 1], done: Array.from({ length: n - 1 }, (_, i) => i), numbered: true, says: `Question ${n} of 5.` });
const guiding = (d, barH, n) => c.marks(d, barH, { count: 4, now: [n - 1], says: `Guiding question ${n} of 4.` });
const fourth = (d, barH, n) => c.marks(d, barH, { count: 3, now: [n - 1], says: `Tip ${n} of 3.` });

/** Three equal fields across the slide. */
const across3 = fills => fills.map((fill, i) => ({ x: [0, 420, 836][i], w: [420, 416, 444][i], fill }));

/** The six steps of building a plan, in lesson 9. */
const building = (d, barH, now) => steps(d, barH, now, `Steps ${now.map(i => i + 1).join(", ")} of 6.`);
/** What an alignment conversation covers, as tabs; its five steps; and the three tips at the end of lesson 10. */
function cover(d, s, now) {
  const top = c.open(d, s, { background: "light" });
  return c.tabs(d, top, ["Equity Policy", "Strategic plan", "What else applies"], now);
}
const meeting = (d, barH, now) => c.marks(d, barH, { count: 5, now, done: Array.from({ length: Math.min(...now) }, (_, i) => i), numbered: true, says: `${now.length > 1 ? "Steps" : "Step"} ${now.map(i => i + 1).join(" and ")} of 5.` });
const aligning = (d, y) => c.route(d, { y, size: 88, label: 26 }, [...["Schedule", "Review", "Formal requirements", "Gaps", "Revise"].map((label, i) => ({ mark: String(i + 1), label })), { label: strong("Confirm") }], "Five numbered steps in a row: schedule, review, formal requirements, gaps, and revise. The row ends at Confirm.");
const align = (d, barH, n) => c.marks(d, barH, { count: 3, now: [n - 1], says: `Tip ${n} of 3.` });

/** Lesson 11: the five areas to ask about, and the five steps of the check. Lesson 12: the three questions of an evaluation. */
const area = (d, barH, n) => c.marks(d, barH, { count: 5, now: [n - 1], says: `Area ${n} of 5.` });
const lasting = (d, barH, n) => c.marks(d, barH, { count: 5, now: [n - 1], done: Array.from({ length: n - 1 }, (_, i) => i), numbered: true, says: `Step ${n} of 5.` });
const evaluation = (d, barH, n) => c.marks(d, barH, { count: 3, now: [n - 1], says: `Evaluation question ${n} of 3.` });
/** Lesson 13: the six steps of a conclusion, and the six steps of a repair. */
const together = (d, barH, now) => steps(d, barH, now, `Steps ${now.map(i => i + 1).join(", ")} of 6.`);
const repair = (d, barH, now) => steps(d, barH, now, `Repair steps ${now.map(i => i + 1).join(", ")} of 6.`);
/** Where a file is: the player keeps a course's downloads under More. */
const getIt = title => [`To download it, choose **More** above the slide. The file is under **Downloads and links**: ${title}.`];
