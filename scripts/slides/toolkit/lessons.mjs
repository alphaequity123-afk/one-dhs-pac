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
import { box, STAGE } from "./kit.mjs";
import { PHOTOS } from "./photos.mjs";

/** The photograph beside each lesson's goals, and the one beside what to keep from it. */
export const GOALS = { 1: ["map", 0.385], 2: ["02"], 3: ["03"], 4: ["04"], 5: ["05"], 6: ["06"], 7: ["07"], 8: ["08"], 9: ["09"], 10: ["10"], 11: ["11"], 12: ["12"], 13: ["13"], 14: ["14"] };

export const KEEP = { 1: ["01b", 0.52] };

/** The six steps as marks at the end of the title bar: the ones in view are white, the ones covered light blue. */
const steps = (d, barH, now, says) => c.marks(d, barH, { count: 6, now, done: Array.from({ length: Math.min(...now) }, (_, i) => i), numbered: true, says });
const STEPS_ROOM = c.marksRoom(6);

export const SLIDES = {
  // ----- Lesson 1 -----
  "L1-S02": (d, s) => c.underPhoto(d, s, PHOTOS["01"], s.on_screen),
  "L1-S04": (d, s) => c.besidePhoto(d, s, PHOTOS["01b"], s.on_screen, { w: 520 }),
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
    ], top, { foot: 536, ladder: [36, 34, 32], most: 120 });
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
      d.words(`Step ${n}`, { x: X, y: y + (h - 240) / 2, w: 176 }, strong(n), { on, size: 184, role: i ? undefined : "body" });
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
  "L1-S13": (d, s) => c.besidePhoto(d, s, PHOTOS.hallway, s.on_screen, { side: "right", w: 640, fill: "light", at: 0.53 }),
  "L1-S14": (d, s) => {
    // The project from its start to its finish: the Toolkit belongs where the design is still being made.
    const top = c.open(d, s, { background: "light" });
    const y = top + 80, h = 120, early = 520;
    d.described("The project", box(X, y, W, h + 24), "A project drawn as one long bar, from its start to its finish. The early part, during design, is dark and marked with the Toolkit. The rest stays pale.");
    d.deco("The whole project", box(X, y, W, h), { fill: "white", outline: "navy", stroke: 4 });
    d.mark("The Toolkit", box(X, y, early, h), strong("The Toolkit"), { shape: "rectangle", fill: "navy", size: 48 });
    c.line(d, box(X, y + h + 14, early, 8), "green");
    d.field("Field", box(0, 392, STAGE.w, STAGE.h - 392), "navy");
    const [first, ...rest] = s.on_screen;
    d.words("Point 1", { x: X, y: 392, w: 480, h: 328 }, first, { on: "navy", size: 48, bold: true, valign: "middle", role: "body" });
    d.words("Reasons", { x: 616, y: 392 + 40, w: RIGHT - 616, h: 328 - 80 }, rest, { on: "navy", size: 34, ruled: true, role: "second" });
  },
};

/** Steps by their numbers: each number as tall as a third of the slide, on its own field, with the step's name under it. */
function bigSteps(d, top, items, fields, foot = STAGE.h) {
  const parts = items.map(text => text.split(/\. /));
  fields.forEach((field, i) => {
    const [n, name] = parts[i];
    const room = c.inside(box(field.x, top, field.w, foot - top));
    d.field(`Step ${n} field`, box(field.x, top, field.w, foot - top), field.fill);
    const size = foot === STAGE.h ? 240 : 160;
    d.words(`Step ${n}`, { x: room.x, y: top + 24, w: 200 }, strong(n), { on: field.fill, size, role: i ? "second" : "body" });
    d.words(`Step ${n} name`, { x: room.x, y: top + 24 + size * 1.3 + 8, w: room.w }, name, { on: field.fill, size: foot === STAGE.h ? 52 : 40, bold: true });
  });
}
