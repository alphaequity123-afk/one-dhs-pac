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
const SAFETY = 1.035;
/** The narrowest the words could come out in the browser, against the widths measured: kerning draws letters in. */
const TIGHT = 0.965;

// ---------------------------------------------------------------------------------------------------------------
// Words

/** A paragraph list from a string, a list of strings, or paragraphs already made. */
export function paragraphs(content, style = "body") {
  if (typeof content === "string") return [{ style, runs: runsOf(content) }];
  return content.map(entry => (typeof entry === "string" ? { style, runs: runsOf(entry) } : entry));
}

/** Runs from a string. "**words**" marks strong words; nothing else is special. */
export function runsOf(text) {
  const runs = [];
  for (const [i, piece] of text.split("**").entries()) if (piece) runs.push(i % 2 ? { text: piece, strong: true } : { text: piece });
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
  const words = [];
  let carry = null;
  for (const run of runs) {
    const weight = run.strong ? strongWeight : baseWeight;
    const pieces = run.text.split(/(\s+)/);
    for (const piece of pieces) {
      if (!piece) continue;
      if (/^\s+$/.test(piece)) { if (carry) { words.push(carry); carry = null; } continue; }
      const w = textWidth(piece, size, weight, spacing, factor);
      carry = carry ? carry + w : w;
    }
  }
  if (carry) words.push(carry);
  const space = charWidth(" ", baseWeight) * size;
  let lines = 1, used = 0;
  for (const w of words) {
    if (used === 0) used = w;
    else if (used + space + w <= width) used += space + w;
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
    const lineHeight = p.style === "heading" || p.style === "subheading" ? 1.2 : LINE;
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

/** The largest size on the ladder at which the paragraphs fit the box. */
export function fitSize(list, width, height, ladder = [32, 30, 28, 26, 24], options) {
  for (const size of ladder) if (blockHeight(list, size, width, options) <= height) return size;
  return ladder.at(-1);
}

/** The room a ruled row's mark takes before its words: a square, an open box, or a number half as large again. */
const rowInset = (style, size, marks) => (style === "numbered" ? 2.35 : style === "list" ? (marks === "box" ? 1.65 : 1.06) : 0) * size;
const ownSize = (p, size) => (p.style === "heading" ? 48 : p.style === "subheading" ? 36 : p.style === "quote" ? 32 : size);

/** The height of each row of a ruled list set at `size`, with no room around it. */
export function rowHeights(list, size, width, { marks } = {}) {
  return list.map(p => {
    const head = p.style === "heading" || p.style === "subheading";
    return Math.ceil(lineCount(p.runs, ownSize(p, size), width - rowInset(p.style, size, marks), 700, head ? 700 : 400) * ownSize(p, size) * (head ? 1.2 : LINE));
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

  /** A field of colour, or any plain filled block: it holds no words of its own. */
  field(name, at, fill) { return this.deco(name, at, { fill, stroke: 1 }); }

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
    const list = strongIf(paragraphs(content, style), bold);
    const room = at.h ?? Infinity;
    const steps = size ? [size] : ladder;
    const chosen = ruled ? fitRows(list, at.w, room, steps, { marks, air }) : steps.find(step => blockHeight(list, step, at.w) <= room) ?? null;
    if (!chosen) {
      const need = ruled ? rowHeights(list, steps.at(-1), at.w, { marks }).reduce((a, b) => a + b + (air ?? 28), 0) : blockHeight(list, steps.at(-1), at.w);
      throw new Error(`${this.id}: the words of "${name}" need ${need} units of height at size ${steps.at(-1)}, and there are ${room}.`);
    }
    // A plain text is cut a little under its width where a line might or might not turn, so it always turns the same way.
    const sure = ruled || align === "center" ? at.w : Math.max(certainWidth(list, chosen, at.w), at.w - 24);
    const need = ruled ? Math.min(room, most ? most * list.length : room) : blockHeight(list, chosen, sure) + 4;
    const y = valign === "top" || room === Infinity ? at.y : valign === "middle" ? at.y + (room - need) / 2 : at.y + room - need;
    const taken = box(at.x, y, sure, need);
    if (on !== (this.background ?? "white")) {
      const outer = box(taken.x - PAD.x, taken.y - PAD.y, taken.w + PAD.x * 2, taken.h + PAD.y * 2);
      if (outer.x <= 0 || outer.x + outer.w >= STAGE.w || outer.y < 0 || outer.y + outer.h > STAGE.h) throw new Error(`${this.id}: "${name}" sits too near the slide's edge.`);
      // The shape is filled, so its margin would cover words already set under it.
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
    const over = 0.12 * chosen, below = (/[gjpqy,;()]/.test(list.at(-1).runs.map(run => run.text).join("")) ? 0.12 : 0.3) * chosen;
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

/** A thin rule. */
export function rule(d, x, y, w, colour = "green", h = 6) {
  return d.deco("Rule", box(x, y, w, h), { shape: "line", outline: colour });
}

/** A filled bar of any size, however small: a marker, an edge, a bar in a chart. */
export function bar(d, name, at, colour = "navy") {
  return d.deco(name, at, { shape: "line", outline: colour });
}

/** An open square drawn from four bars. */
export function frameBox(d, name, at, colour = "navy", thick = 3) {
  bar(d, `${name} top`, box(at.x, at.y, at.w, thick), colour);
  bar(d, `${name} bottom`, box(at.x, at.y + at.h - thick, at.w, thick), colour);
  bar(d, `${name} left`, box(at.x, at.y, thick, at.h), colour);
  bar(d, `${name} right`, box(at.x + at.w - thick, at.y, thick, at.h), colour);
}

/**
 * Points down a column, each with a small marker at its first line. Returns the y below the last point.
 * `marker` is "square" (a small green square), "box" (an open tick box), "number" (a numbered circle) or "none".
 * `planPoints` works out the size and the heights without drawing, for a layout that needs them first.
 */
export function planPoints(items, w, h, { ladder = [32, 30, 28, 26, 24], marker = "square", gapScale = 0.7, bold = false } = {}) {
  const inset = marker === "none" ? 0 : marker === "number" ? 88 : marker === "box" ? 52 : 40;
  const width = w - inset;
  const lists = items.map(item => strongIf(paragraphs(item), bold));
  let size = ladder.at(-1), heights = [], widths = [], gap = 0;
  const sum = () => heights.reduce((a, b, i) => a + (marker === "number" ? Math.max(b, 64) : b), 0) + gap * (items.length - 1);
  for (const candidate of ladder) {
    widths = lists.map(list => certainWidth(list, candidate, width));
    heights = lists.map((list, i) => blockHeight(list, candidate, widths[i]) + 4);
    gap = Math.round(candidate * gapScale);
    size = candidate;
    if (sum() <= h) break;
  }
  return { inset, lists, size, heights, widths, gap, total: sum() };
}

export function points(d, items, x, y, w, h, options = {}) {
  const { marker = "square", markerFill = "green", readNumbers = false, center = false, name = "Point" } = options;
  const { inset, lists, size, heights, widths, gap, total } = planPoints(items, w, h, options);
  let top = center ? y + Math.max(0, Math.floor((h - total) / 2)) : y;
  const line = size * LINE;
  lists.forEach((list, i) => {
    const rowHeight = marker === "number" ? Math.max(heights[i], 64) : heights[i];
    const textTop = marker === "number" ? top + Math.max(0, Math.round((64 - heights[i]) / 2)) : top;
    if (marker === "square") bar(d, "Marker", box(x + 4, textTop + line / 2 - 7, 14, 14), markerFill);
    if (marker === "box") frameBox(d, "Tick box", box(x, textTop + line / 2 - 16, 32, 32), "navy");
    if (marker === "number") {
      d.deco("Number circle", box(x, top, 64, 64), { shape: "circle", fill: "light", outline: "navy" });
      d.text(`Number ${i + 1}`, box(x, top + 12, 64, 40), `**${i + 1}**`, { size: 30, align: "center", skip: !readNumbers });
    }
    d.text(`${name} ${i + 1}`, box(x + inset, textTop, widths[i], heights[i]), list, { size });
    top += rowHeight + gap;
  });
  return top - gap;
}

/**
 * A card drawn from a plain shape with words set on it, so the words can be any size. `tone` picks the colours:
 * "pale" (pale fill, line outline), "light" (light blue fill), "white" (white, navy outline), "now" (light blue with
 * a navy outline: the one in view), "done" (pale with a green outline) or "later" (white with a line outline).
 */
const TONES = {
  pale: { fill: "pale", outline: "line" },
  light: { fill: "light", outline: "light" },
  white: { fill: "white", outline: "navy" },
  now: { fill: "light", outline: "navy" },
  done: { fill: "pale", outline: "green" },
  later: { fill: "white", outline: "line" },
  dashed: { fill: "white", outline: "line" },
};

export function plate(d, name, at, tone = "pale", shape = "rectangle") {
  return d.deco(name, at, { shape, ...TONES[tone] });
}

/** Words set on a plate, fitted to it. Returns the text object. */
export function plateText(d, name, at, content, { tone = "pale", shape = "rectangle", ladder = [28, 26, 24], align, skip, pad = 24, padY = Math.min(pad, 20), top = false, topBar, bold = false, blockH } = {}) {
  plate(d, `${name} card`, at, tone, shape);
  if (topBar) bar(d, `${name} edge`, box(at.x, at.y, at.w, 10), topBar);
  const list = strongIf(paragraphs(content), bold);
  const edge = topBar ? 10 : 0;
  const innerW = at.w - pad * 2, innerH = at.h - padY * 2 - edge;
  const size = fitSize(list, innerW, innerH, ladder);
  const sureW = certainWidth(list, size, innerW);
  const height = blockHeight(list, size, sureW) + 4;
  if (height > at.h - edge - 8) throw new Error(`${d.id}: the words of "${name}" need ${height} units and its card has ${at.h - edge - 8}.`);
  // `blockH` is the height of the tallest words in a row of cards: every card then starts its words at the same line.
  const y = top ? at.y + padY + edge : at.y + edge + Math.round((at.h - edge - Math.max(height, blockH ?? 0)) / 2);
  const x = at.x + pad + (align === "center" ? Math.round((innerW - sureW) / 2) : 0);
  return d.text(name, box(x, y, sureW, height), list, { size, align, skip });
}

/** The same paragraphs with every run strong, when `bold` is set. */
export function strongIf(list, bold) {
  return bold ? list.map(p => ({ ...p, runs: p.runs.map(r => ({ ...r, strong: true })) })) : list;
}

/** Equal boxes across a row. */
export function across(n, x, y, w, h, gap = 24) {
  const each = Math.floor((w - gap * (n - 1)) / n);
  return Array.from({ length: n }, (_, i) => box(x + i * (each + gap), y, each, h));
}

/**
 * A strip of labelled chips with one or more in view, read as one described drawing. `state(i)` gives each chip's
 * tone: "now", "done" or "later". Returns the y below the strip.
 */
export function strip(d, labels, x, y, w, state, description, { size = labels.length <= 3 ? 28 : labels.length === 4 ? 26 : 24, gap = 16, numbered = false } = {}) {
  const boxes = across(labels.length, x, y, w, 10, gap);
  const inner = boxes[0].w - 24;
  const chips = labels.map((label, i) => {
    const text = numbered ? `${i + 1}. ${label}` : label;
    const list = strongIf(paragraphs(text), state(i) === "now");
    const sure = certainWidth(list, size, inner);
    return { list, sure, height: blockHeight(list, size, sure) + 2 };
  });
  const h = Math.max(...chips.map(chip => chip.height)) + 26;
  d.described("Strip", box(x, y, w, h + 10), description);
  chips.forEach((chip, i) => {
    const tone = state(i);
    const at = box(boxes[i].x, y, boxes[i].w, h);
    plate(d, `Chip ${i + 1}`, at, tone, "rounded");
    d.text(`Chip ${i + 1} words`, box(at.x + 12 + Math.round((inner - chip.sure) / 2), y + Math.round((h - chip.height) / 2), chip.sure, chip.height), chip.list, { size, align: "center", skip: true });
    if (tone === "now") rule(d, at.x + 28, y + h + 4, at.w - 56, "green", 6);
  });
  return y + h + 10;
}

/**
 * A row of numbered circles joined by a line, read as one described drawing. `state(i)` is "now", "done" or
 * "later"; `labels` (optional) sit under the circles. Returns the y below the track.
 */
export function track(d, count, x, y, w, state, description, { labels, size = 72, labelSize = 24, last } = {}) {
  const step = (w - size) / (count - 1);
  const labelWidth = Math.min(Math.floor(step) - 8, 220);
  const labelLines = labels ? Math.max(...labels.map(label => lineCount(runsOf(label), labelSize, labelWidth))) : 0;
  const labelHeight = labels ? Math.ceil(labelLines * labelSize * LINE) + 4 : 0;
  const height = size + (labels ? 12 + labelHeight : 0);
  d.described("Track", box(x, y, w, height), description);
  rule(d, x + size / 2, y + size / 2 - 3, w - size, "line", 6);
  for (let i = 0; i < count; i++) {
    const cx = x + i * step;
    plate(d, `Circle ${i + 1}`, box(cx, y, size, size), state(i), "circle");
    const mark = last && i === count - 1 ? last : String(i + 1);
    const markSize = mark.length > 2 ? 24 : 32;
    d.text(`Circle ${i + 1} number`, box(cx, y + Math.round((size - markSize * LINE) / 2), size, Math.ceil(markSize * LINE) + 2), `**${mark}**`, { size: markSize, align: "center", skip: true });
    if (labels) {
      const lx = Math.max(x - 40 < 0 ? 0 : x - 40, Math.min(cx + size / 2 - labelWidth / 2, STAGE.w - labelWidth));
      d.text(`Circle ${i + 1} label`, box(lx, y + size + 12, labelWidth, labelHeight), state(i) === "now" ? `**${labels[i]}**` : labels[i], { size: labelSize, align: "center", skip: true });
    }
  }
  return y + height;
}

/** A small label above the words: "Requirement 1 of 4". Returns the y below it. */
export function tag(d, words, x, y) {
  const w = Math.ceil(textWidth(words, 24, 700)) + 8;
  d.text("Tag", box(x, y, Math.min(w, 1120), 34), `**${words}**`, { size: 24 });
  rule(d, x, y + 38, 72, "green", 6);
  return y + 60;
}
