/**
 * The drawing kit for the Toolkit slide course: how wide words are, and the objects a slide is made of.
 *
 * Everything here writes plain slide-format objects (docs/SLIDE-FORMAT.md). Sizes are in stage units, on the
 * 1280 by 720 stage. Words are fitted with the widths in font-widths.json (measure-font.mjs), so a box is as tall as
 * its words need and nothing runs past its box in the player.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const WIDTHS = JSON.parse(readFileSync(join(here, "font-widths.json"), "utf8"));

export const STAGE = { w: 1280, h: 720 };
/** The stage's line height, and a little room so rounding in the browser never cuts a line. */
export const LINE = 1.3;
/** How far apart lines are at a size, as a share of it: large words are set closer, as in style.css (.is-display, .is-poster). */
export const lineOf = size => (size >= 72 ? 1.08 : size >= 36 ? 1.2 : LINE);
const SAFETY = 1.035;
/** The narrowest the words could come out in the browser, against the widths measured: kerning draws letters in. */
const TIGHT = 0.965;
/** A word with a hyphen in it stays on one line in the player unless it is longer than this (browser/slide-player/app.ts). */
const WHOLE_WORD = 18;
/** The parts a word can be broken into at the end of a line. */
const partsOf = word => (word.length <= WHOLE_WORD ? [word] : word.split(/(?<=[A-Za-z]-)(?=[A-Za-z])/));

// ---------------------------------------------------------------------------------------------------------------
// Words

/** A paragraph list from a string, a list of strings, or paragraphs already made. */
export function paragraphs(content, style = "body") {
  if (typeof content === "string") return [{ style, runs: runsOf(content) }];
  return content.map(entry => (typeof entry === "string" ? { style, runs: runsOf(entry) } : entry));
}

/** Straight quotation marks and apostrophes, set as print sets them. The words themselves stay as they are. */
export const typeset = text => text
  .replace(/(^|[\s([])"/g, "$1“").replace(/"/g, "”")
  .replace(/(^|[\s([“])'/g, "$1‘").replace(/'/g, "’");

/** Runs from a string. "**words**" marks strong words; nothing else is special. */
export function runsOf(text) {
  const runs = [];
  // A step keeps its number beside it: the line never turns between the two.
  for (const [i, piece] of text.replace(/\b([Ss]teps?|[Ll]essons?) (?=\d)/g, "$1\u00a0").split("**").entries()) if (piece) runs.push(i % 2 ? { text: piece, strong: true } : { text: piece });
  return runs;
}

/** A point whose label before the first colon is strong: "Program manager: ..." */
export function lead(text) {
  const at = text.indexOf(": ");
  return at > 1 && at < 48 ? `**${text.slice(0, at + 1)}**${text.slice(at + 1)}` : text;
}

const charWidth = (c, weight) => (WIDTHS[weight][c] ?? WIDTHS[weight].n) / 1000;

/** The width of some words on one line. */
export function textWidth(text, size, weight = 400, spacing = 0, factor = SAFETY) {
  let sum = 0;
  for (const c of text) sum += charWidth(c, weight) + spacing;
  return sum * size * factor;
}

/** How many lines a paragraph's runs take in a box `width` wide. */
export function lineCount(runs, size, width, strongWeight = 700, baseWeight = 400, spacing = 0, factor = SAFETY) {
  // A line turns at a space, and after a hyphen inside a long word: the player keeps the short ones whole.
  const words = [];
  let carry = null, spaced = false;
  const close = () => { if (carry) words.push(carry); carry = null; };
  for (const run of runs) {
    const weight = run.strong ? strongWeight : baseWeight;
    const pieces = run.text.split(/([ \n\t]+)/).flatMap(partsOf);
    for (const piece of pieces) {
      if (piece === "") { if (carry?.hyphen) close(); continue; }
      if (/^[ \n\t]+$/.test(piece)) { close(); spaced = true; continue; }
      if (carry?.hyphen) close();
      const w = textWidth(piece, size, weight, spacing, factor);
      if (carry) carry.w += w; else { carry = { w, spaced }; spaced = false; }
      carry.hyphen = /[A-Za-z]-$/.test(piece);
    }
  }
  close();
  const space = charWidth(" ", baseWeight) * size;
  let lines = 1, used = 0;
  for (const { w, spaced: apart } of words) {
    const before = apart ? space : 0;
    if (used === 0) used = w;
    else if (used + before + w <= width) used += before + w;
    else { lines++; used = w; }
  }
  return lines;
}

/** The height of paragraphs set at `size` in a box `width` wide, as the player's stylesheet lays them out. */
export function blockHeight(list, size, width, { bold = false } = {}) {
  let height = 0;
  list.forEach((p, i) => {
    const last = i === list.length - 1;
    const isList = p.style === "list" || p.style === "numbered";
    const own = p.style === "heading" ? 48 : p.style === "subheading" ? 36 : p.style === "quote" ? 32 : size;
    const lineHeight = p.style === "heading" || p.style === "subheading" ? 1.2 : lineOf(size);
    const inner = width - (isList ? 1.3 * size : 0) - (p.style === "quote" ? 0.8 * own + 6 : 0);
    const weight = bold || p.style === "heading" || p.style === "subheading" ? 700 : 400;
    const lines = lineCount(p.runs, own, inner, 700, weight);
    height += lines * own * lineHeight;
    if (!last) {
      const next = list[i + 1];
      const nextIsList = next.style === "list" || next.style === "numbered";
      height += isList && nextIsList && next.style === p.style ? 0.25 * size : 0.5 * (p.style === "heading" || p.style === "subheading" ? own : size);
    }
  });
  return Math.ceil(height);
}

/**
 * The widest box, no wider than `width`, in which these paragraphs break into the same lines whether the browser
 * draws the words a little wider or a little narrower than measured. A box is as tall as its lines, so a line that
 * might or might not turn would leave a gap or run over; a slightly narrower box makes the turn certain.
 */
export function certainWidth(list, size, width, { bold = false } = {}) {
  const inner = (p, w) => {
    const isList = p.style === "list" || p.style === "numbered";
    const own = p.style === "heading" ? 48 : p.style === "subheading" ? 36 : p.style === "quote" ? 32 : size;
    return [own, w - (isList ? 1.3 * size : 0) - (p.style === "quote" ? 0.8 * own + 6 : 0)];
  };
  const agrees = w => list.every(p => {
    const [own, room] = inner(p, w);
    const weight = bold || p.style === "heading" || p.style === "subheading" ? 700 : 400;
    return lineCount(p.runs, own, room, 700, weight) === lineCount(p.runs, own, room, 700, weight, 0, TIGHT);
  });
  let w = width;
  for (let tries = 0; tries < 12 && !agrees(w); tries++) w = Math.floor(w * 0.985);
  return agrees(w) ? w : width;
}

/** How tall Draw.words sets these paragraphs at a size in a width, where they are not ruled: their lines, and a little room. */
export const setHeight = (list, size, width) => blockHeight(list, size, setWidth(list, size, width)) + 4;
/** The width it gives them: a little under the room there is, where a line might or might not turn, so it always turns the same way. */
const setWidth = (list, size, width) => Math.max(certainWidth(list, size, width), width - 24);

/** The room a ruled row's mark takes before its words: a square, an open box, or a number half as large again. */
const rowInset = (style, size, marks) => (style === "numbered" ? 2.35 : style === "list" ? (marks === "box" ? 1.65 : 1.06) : 0) * size;
const ownSize = (p, size) => (p.style === "heading" ? 48 : p.style === "subheading" ? 36 : p.style === "quote" ? 32 : size);

/** The height of each row of a ruled list set at `size`, with no room around it. */
export function rowHeights(list, size, width, { marks } = {}) {
  return list.map(p => {
    const head = p.style === "heading" || p.style === "subheading";
    return Math.ceil(lineCount(p.runs, ownSize(p, size), width - rowInset(p.style, size, marks), 700, head ? 700 : 400) * ownSize(p, size) * (head ? 1.2 : lineOf(size)));
  });
}

/**
 * The largest size on the ladder at which a ruled list fits its box: with every row inside an equal share of the
 * height where that can be, and in any case with `air` units around each row's words.
 */
export function fitRows(list, width, height, ladder = [40, 36, 32, 30, 28], { marks, air = 28 } = {}) {
  const share = height / list.length;
  const rows = size => rowHeights(list, size, width, { marks }).map(h => h + air);
  return ladder.find(size => rows(size).every(h => h <= share)) ?? ladder.find(size => rows(size).reduce((a, b) => a + b, 0) <= height) ?? null;
}

/** Whether two boxes share more than an edge. */
const meet = (a, b) => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
/** The room the player keeps between a shape's edge and its words (style.css, .o-shape): 32 at the sides, 24 above and below. */
const PAD = { x: 32, y: 24 };

// ---------------------------------------------------------------------------------------------------------------
// One slide being drawn

const two = n => String(n).padStart(2, "0");
export const box = (x, y, w, h) => ({ x: Math.round(x), y: Math.round(y), w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)) });

export class Draw {
  /**
   * The finished Toolkit course's pages: words to read stand on white, activities and recordings on light blue, and navy
   * is kept for headers, covers and key messages. Set before a course is drawn, it turns the fields a layout asks for
   * in navy or blue to those colours on every slide that is not navy itself.
   */
  static paper = false;
  on(fill) {
    if (!Draw.paper || (this.background ?? "white") === "navy") return fill;
    return { navy: this.background === "light" ? "light" : "white", blue: "light" }[fill] ?? fill;
  }
  /** The colour a small shape stands on, on such a page: a field that was turned white or light blue. */
  groundAt(at) {
    if (!Draw.paper || (this.background ?? "white") === "navy") return undefined;
    const cx = at.x + at.w / 2, cy = at.y + at.h / 2;
    return (this.fields ?? []).findLast(({ at: f, target, turned }) => turned && target === this.target && f.x <= cx && f.x + f.w >= cx && f.y <= cy && f.y + f.h >= cy)?.fill;
  }
  /** The fields of a set, white and light blue in turn, on such a page. */
  inTurn(fills, cols = 1) { return Draw.paper && (this.background ?? "white") === "white" ? fills.map((_, i) => ((i % cols) + Math.floor(i / cols)) % 2 ? "light" : "white") : fills; }

  /** @param {number} lesson @param {number} place the slide's place in its lesson, from 1 */
  constructor(lesson, place) {
    this.base = `l${two(lesson)}s${two(place)}`;
    this.id = `${this.base}sl`;
    this.count = 0;
    /** Back to front. */
    this.objects = [];
    /** The order the slide is read in. */
    this.order = [];
    this.panels = [];
    this.target = this;
  }

  newId(letter = "x") { return `${this.base}${letter}${String(++this.count).padStart(3, "0")}`; }

  /** Adds an object to the slide, or to the panel being drawn. */
  put(object, read = true) {
    this.target.objects.push(object);
    if (read) this.target.order.push(object.id);
    return object;
  }

  title(at) { return this.put({ kind: "title", id: this.newId(), name: "Title", box: at, role: "title" }); }

  /** Has an object read right after the slide's title, however late it was drawn. */
  readAfterTitle(object) {
    this.order.splice(this.order.indexOf(object.id), 1);
    this.order.splice(this.order.indexOf(this.objects.find(entry => entry.kind === "title").id) + 1, 0, object.id);
  }

  /**
   * Words. `size` is in units; `skip` keeps them out of the reading order (they are part of a described drawing).
   * `ruled` makes the engine's ruled list of them, and `start` is the number its first numbered row carries.
   */
  text(name, at, content, { size = 28, align, skip, role, ruled, start } = {}) {
    const object = { kind: "text", id: this.newId(), name, box: at, paragraphs: paragraphs(content) };
    if (role) object.role = role;
    if (skip) object.reading = "skip";
    if (size === 32) object.size = "large"; else if (size !== 28) object.size = size;
    if (align === "center") object.align = "center";
    if (ruled) object.ruled = true;
    if (start && start > 1) object.start = start;
    return this.put(object, !skip);
  }

  /**
   * A shape with no words: part of the drawing, not read. `stroke` is how thick its outline (or a line, or an arrow's
   * shaft) is drawn, `dashed` dashes it, and `direction` turns an arrow. A shape is never smaller than its own outline.
   */
  deco(name, at, { shape = "rectangle", fill, outline, stroke, dashed, direction } = {}) {
    const least = shape === "line" || shape === "arrow" ? 1 : 2 * (stroke ?? 4);
    // What stood out in white on a navy field stands out in navy, or light blue, on the page's white one.
    const under = this.groundAt(at);
    if (under && under !== "navy") {
      if (outline === "white" && fill !== "navy" && fill !== "blue") outline = "navy";
      if (outline === "line" && shape === "line") outline = "blue";
      if (fill === under) fill = under === "white" ? "light" : "white";
    }
    if (at.w < least || at.h < least) throw new Error(`${this.id}: the ${shape} "${name}" is ${at.w} by ${at.h}; its outline alone needs ${least} by ${least}.`);
    const object = { kind: "shape", id: this.newId(), name, box: at, shape };
    if (fill) object.fill = fill;
    if (outline) object.outline = outline;
    if (stroke) object.stroke = stroke;
    if (dashed) object.dashed = true;
    if (direction && direction !== "right") object.direction = direction;
    return this.put(object, false);
  }

  /**
   * A mark: a small shape with a word or a number in its middle, such as a stop on a path. Part of a drawing, so it is
   * not read unless `read` is set. The words take the colour of the fill (white on navy, green and blue).
   */
  mark(name, at, words, { shape = "circle", fill, outline, stroke, dashed, size = 24, read = false } = {}) {
    const object = { kind: "shape", id: this.newId(), name, box: at, shape, paragraphs: paragraphs(words), align: "center" };
    if (fill) object.fill = fill;
    if (outline) object.outline = outline;
    if (stroke) object.stroke = stroke;
    if (dashed) object.dashed = true;
    if (size === 32) object.size = "large"; else if (size !== 28) object.size = size;
    if (!read) object.reading = "skip";
    return this.put(object, read);
  }

  /** A field of colour, or any plain filled block (or, with `shape`, a rounded one): it holds no words of its own. */
  field(name, at, fill, { shape = "rectangle" } = {}) {
    const asked = fill;
    fill = this.on(fill);
    const made = this.put({ kind: "shape", id: this.newId(), name, box: at, shape, fill, stroke: 1 }, false);
    (this.fields ??= []).push({ name, at: box(at.x, at.y, at.w, at.h), fill, turned: fill !== asked, target: this.target });
    return made;
  }

  /**
   * Words set exactly where `at` says, on a field of the colour `on`: x, y and w are the words' own edges, not a box's.
   * On a field they are the words of a shape in the field's colour, which sets their colour and the colour of their
   * lines and marks; on the slide's own background they are a plain text.
   *
   * The size is the largest on `ladder` that fits `at.h` (left out: as tall as the words need at the first size).
   * `valign` sets where shorter words sit in that height: "top", "middle" or "bottom". `ruled` shares the height between
   * the rows, no row taller than `most`. Returns the box the words take.
   */
  words(name, at, content, { on = "white", style = "body", size, ladder = [40, 36, 32, 30, 28], bold = false, ruled = false, marks, start, most, air, valign = "top", align, role, skip } = {}) {
    on = this.on(on);
    const list = strongIf(paragraphs(content, style), bold);
    const room = at.h ?? Infinity;
    // A word wider than its box would run past it at any height.
    const widest = (step, parts) => Math.max(...list.flatMap(p => p.runs.flatMap(run => run.text.split(/[ \n\t]+/).flatMap(parts).map(word => textWidth(word, step, run.strong ? 700 : 400))))) + (list.some(p => p.style !== "body") ? rowInset(style, step, marks) : 0);
    const asked = size ? [size] : ladder;
    // A smaller size that keeps a long word with a hyphen on one line is better than a line that turns inside it.
    const whole = asked.filter(step => widest(step, word => [word]) <= at.w);
    const steps = whole.length ? whole : asked.filter(step => widest(step, partsOf) <= at.w);
    if (!steps.length) throw new Error(`${this.id}: "${name}" has a word wider than its ${Math.round(at.w)} units at size ${size ?? ladder.at(-1)}.`);
    const chosen = ruled ? fitRows(list, at.w, room, steps, { marks, air }) : steps.find(step => blockHeight(list, step, at.w) <= room) ?? null;
    if (!chosen) {
      const need = ruled ? rowHeights(list, steps.at(-1), at.w, { marks }).reduce((a, b) => a + b + (air ?? 28), 0) : blockHeight(list, steps.at(-1), at.w);
      throw new Error(`${this.id}: the words of "${name}" need ${need} units of height at size ${steps.at(-1)}, and there are ${room}.`);
    }
    const sure = ruled || align === "center" ? at.w : setWidth(list, chosen, at.w);
    const need = ruled ? Math.min(room, most ? most * list.length : room) : blockHeight(list, chosen, sure) + 4;
    const y = valign === "top" || room === Infinity ? at.y : valign === "middle" ? at.y + (room - need) / 2 : at.y + room - need;
    // The largest words are set so close that their last line hangs a little under its own height. A shape's margin holds that.
    const hang = chosen >= 72 && on === (this.background ?? "white") ? Math.ceil(chosen * 0.12) : 0;
    const taken = box(at.x, y, sure, Math.min(need + hang, STAGE.h - y));
    if (on !== (this.background ?? "white")) {
      const outer = box(taken.x - PAD.x, taken.y - PAD.y, taken.w + PAD.x * 2, taken.h + PAD.y * 2);
      // Under 96 units a shape is a mark, with its words in its middle, so this one is never that low.
      if (outer.h < 96) { outer.y -= Math.floor((96 - outer.h) / 2); outer.h = 96; }
      if (outer.x <= 0 || outer.x + outer.w >= STAGE.w || outer.y < 0 || outer.y + outer.h > STAGE.h) throw new Error(`${this.id}: "${name}" sits too near the slide's edge.`);
      // The shape is filled: past the edge of the field it stands on, its margin would show as a step in that edge.
      const cx = taken.x + taken.w / 2, cy = taken.y + taken.h / 2;
      const field = (this.fields ?? []).findLast(({ at: f, target }) => target === this.target && f.x <= cx && f.x + f.w >= cx && f.y <= cy && f.y + f.h >= cy);
      if (!field || field.fill !== on) throw new Error(`${this.id}: "${name}" is set to stand on ${on}, and ${field ? `the field under it is ${field.fill}` : "there is no field under it"}.`);
      const past = Math.max(field.at.x - outer.x, field.at.y - outer.y, outer.x + outer.w - field.at.x - field.at.w, outer.y + outer.h - field.at.y - field.at.h);
      if (past > 0) throw new Error(`${this.id}: "${name}" goes ${past} units past the edge of "${field.name}": leave ${PAD.y} units above and below its words, and ${PAD.x} at the sides.`);
      // Its margin would cover words already set under it, too.
      const under = (this.set ??= []).find(before => before.target === this.target && meet(before.at, outer));
      if (under) throw new Error(`${this.id}: "${name}" would cover "${under.name}": leave ${PAD.y} units between them, or ${PAD.x} side by side.`);
      const object = { kind: "shape", id: this.newId(), name, box: outer, shape: "rectangle", fill: on, paragraphs: list };
      this.look(object, { size: chosen, align, ruled, marks, start, role, skip });
      this.put(object, !skip);
    } else {
      const object = { kind: "text", id: this.newId(), name, box: taken, paragraphs: list };
      this.look(object, { size: chosen, align, ruled, marks, start, role, skip });
      this.put(object, !skip);
    }
    // What a later field must not cover: the lines without the slack over and under them, which is more where no letter hangs below its line.
    const slack = (lineOf(chosen) - 1.06) / 2, over = Math.max(0, slack) * chosen, below = (Math.max(0, slack) + (/[gjpqy,;()]/.test(list.at(-1).runs.map(run => run.text).join("")) ? 0 : 0.18)) * chosen;
    (this.set ??= []).push({ name, at: ruled ? taken : box(taken.x, taken.y + over, taken.w, Math.max(1, taken.h - over - below)), target: this.target });
    return { ...taken, size: chosen };
  }

  /** The fields of an object's look that differ from the engine's own. */
  look(object, { size, align, ruled, marks, start, role, skip }) {
    if (role) object.role = role;
    if (skip) object.reading = "skip";
    if (size === 32) object.size = "large"; else if (size !== 28) object.size = size;
    if (align === "center") object.align = "center";
    if (ruled) object.ruled = true;
    if (marks) object.marks = marks;
    if (start && start > 1) object.start = start;
  }

  /** A drawing's description: an unseen shape over it that screen readers meet as one image. */
  described(name, at, description) {
    return this.put({ kind: "shape", id: this.newId(), name, box: at, shape: "rectangle", description });
  }

  /** A shape with its own words, in the shape's text colour (white on navy, green and blue). */
  card(name, at, content, { shape = "rectangle", fill, outline, skip } = {}) {
    const object = { kind: "shape", id: this.newId(), name, box: at, shape, paragraphs: paragraphs(content) };
    if (fill) object.fill = fill;
    if (outline) object.outline = outline;
    if (skip) object.reading = "skip";
    return this.put(object, !skip);
  }

  picture(name, at, media, { alt, focus, fit = "fill", decorative, role } = {}) {
    const object = { kind: "picture", id: this.newId(), name, box: at, media, fit };
    if (role) object.role = role;
    if (focus) object.focus = focus;
    if (decorative) object.decorative = true; else if (alt) object.alt = alt;
    return this.put(object, !decorative);
  }

  button(name, at, label, then, style = "secondary") {
    return this.put({ kind: "button", id: this.newId("b"), name, box: at, label, style, when: [{ then }] });
  }

  /** Draws a panel: objects put while `draw` runs go into it. */
  panel(name, heading, area, draw, kind = "panel") {
    const panel = { id: this.newId("p"), name, kind, heading, area, objects: [], order: [] };
    const before = this.target;
    this.target = panel;
    draw();
    this.target = before;
    this.panels.push(panel);
    return panel;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Parts used on many slides

/** The same paragraphs with every run strong, when `bold` is set. */
export function strongIf(list, bold) {
  return bold ? list.map(p => ({ ...p, runs: p.runs.map(r => ({ ...r, strong: true })) })) : list;
}

/** Equal boxes across a row. */
export function across(n, x, y, w, h, gap = 24) {
  const each = Math.floor((w - gap * (n - 1)) / n);
  return Array.from({ length: n }, (_, i) => box(x + i * (each + gap), y, each, h));
}
