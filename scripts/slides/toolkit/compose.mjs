/**
 * How a content slide of the Toolkit course is composed: fields of colour and photographs that run from the title bar
 * to the slide's edges, with the words set large on them. No slide is a bare page, and slides that follow one another
 * use different compositions (lessons.mjs chooses), while the title bar, the margins and the type stay where they are.
 *
 * Every function draws with the kit's Draw on a 1280 by 720 stage. The words keep to x 80 and x 1200.
 */
import { across, blockHeight, box, certainWidth, lineCount, paragraphs, runsOf, STAGE, textWidth } from "./kit.mjs";
import { focusOf } from "./photos.mjs";

export const X = 80, RIGHT = 1200, W = RIGHT - X;
/** The lowest a slide's words go. */
export const FOOT = 680;
const BAR = 112;

export const strong = text => `**${text}**`;
/** A point's label and the rest: "Before: the analysis can still move" gives ["Before", "the analysis can still move"]. */
export function split(text) {
  const at = text.indexOf(": ");
  return at > 0 ? [text.slice(0, at), text.slice(at + 2)] : [text, ""];
}
/** The same as two lines: the label, bold with its colon, over the rest. */
export function labelled(text) {
  const [label, rest] = split(text);
  return rest ? [strong(`${label}:`), rest] : [text];
}
/** The thin lines that divide a field: quiet on both dark and light ones. */
const lineOn = fill => (fill === "navy" ? "blue" : fill === "blue" ? "navy" : "line");

export function line(d, at, colour) { return d.deco("Line", at, { shape: "line", outline: colour }); }

/** A photograph in its place, trimmed so its faces stay whole. `at` is the part of its width to centre a tall trim on. */
export function photo(d, place, picture, at) {
  return d.picture("Photograph", place, picture.id, { alt: picture.alt, focus: focusOf(picture, place.w, place.h, at), role: "picture" });
}

/**
 * The title in its green bar. `design` and `background` name the engine's design the slide is drawn on. `room` keeps
 * the end of the bar free for something drawn on it. Returns the y where the bar ends.
 */
export function open(d, s, { design = "title-and-text", background = "white", room = 0 } = {}) {
  d.design = design;
  d.background = background;
  const lines = lineCount(runsOf(s.title), 48, W - room, 700, 700, -0.015);
  const h = lines <= 1 ? BAR : lines === 2 ? 152 : 208;
  d.title(box(0, 0, STAGE.w - room, h));
  if (room) d.field("Bar", box(STAGE.w - room, 0, room, h), "green");
  return h;
}

/** Where a slide stands in a set, as marks at the end of the title bar: numbers for steps, plain squares for a set in no order. */
const MARK = 44;
export const marksRoom = count => count * MARK + (count - 1) * 12 + 80 + 48;
export function marks(d, barH, { count, now, done = [], numbered = false, says }) {
  const width = count * MARK + (count - 1) * 12;
  const y = Math.round((barH - MARK) / 2);
  d.described("Place", box(RIGHT - width, y, width, MARK), says);
  for (let i = 0; i < count; i++) {
    const here = now.includes(i), past = done.includes(i);
    const at = box(RIGHT - width + i * (MARK + 12), y, MARK, MARK);
    const look = here ? { fill: "white" } : past ? { fill: "light" } : { fill: "green", outline: "white", stroke: 2 };
    if (numbered) d.mark(`Mark ${i + 1}`, at, here ? strong(String(i + 1)) : String(i + 1), { ...look, size: 24 });
    else d.deco(`Mark ${i + 1}`, box(at.x + 8, at.y + 8, MARK - 16, MARK - 16), { shape: "rectangle", ...look });
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The slides every lesson has

/** Numbered goals carry their own numbers in the storyboard ("1. The purpose"); the list then draws them. */
function listOf(items) {
  const numbered = items.every((text, i) => text.startsWith(`${i + 1}. `));
  return { style: numbered ? "numbered" : "list", items: numbered ? items.map(text => text.replace(/^\d+\. /, "")) : items };
}

/** What a lesson covers: a tall part of its photograph, and the goals beside it. */
export function goals(d, s, picture, { at } = {}) {
  const top = open(d, s, { design: "photo-and-list", background: "light" });
  photo(d, box(0, top, 480, STAGE.h - top), picture, at);
  const { style, items } = listOf(s.on_screen);
  d.words("Goals", { x: 544, y: top + 24, w: RIGHT - 544, h: STAGE.h - top - 48 }, items, { on: "light", style, ruled: true, ladder: [44, 40, 36, 32, 30], role: "body" });
}

/** What to keep from a lesson: the points on navy, and a tall photograph at the end. */
export function summary(d, s, picture, { at } = {}) {
  const top = open(d, s, { design: "words-on-navy" });
  const w = 416;
  d.field("Field", box(0, top, STAGE.w - w, STAGE.h - top), "navy");
  d.words("Points to keep", { x: X, y: top + 24, w: STAGE.w - w - X - 56, h: STAGE.h - top - 48 }, s.on_screen, { on: "navy", style: "list", ruled: true, ladder: [40, 36, 32, 30, 28], role: "body" });
  photo(d, box(STAGE.w - w, top, w, STAGE.h - top), picture, at);
}

/** What to do with one's own work: a sheet of rows, each with an open box. */
export function yourTurn(d, s) {
  const top = open(d, s, { background: "light" });
  d.field("Sheet edge", box(X, top + 48, 16, STAGE.h - top - 96), "navy");
  d.field("Sheet", box(X + 16, top + 48, W - 16, STAGE.h - top - 96), "white");
  d.words("Things to do", { x: X + 72, y: top + 64, w: W - 72 - 56, h: STAGE.h - top - 128 }, s.on_screen, { on: "white", style: "list", ruled: true, marks: "box", ladder: [40, 36, 32, 30], role: "body" });
}

// ---------------------------------------------------------------------------------------------------------------
// Words with a photograph

/** Words on a field beside a photograph, both as tall as the slide under its bar. */
export function besidePhoto(d, s, picture, items, { side = "left", w = 576, fill = "navy", ladder = [38, 36, 34, 32, 30, 28], at, style = "body", bold = false, ...options } = {}) {
  const top = open(d, s, { design: "words-on-navy", background: fill === "light" ? "light" : "white", ...options });
  const h = STAGE.h - top;
  const fieldX = side === "left" ? 0 : STAGE.w - w;
  if (side === "right") photo(d, box(0, top, STAGE.w - w, h), picture, at);
  d.field("Field", box(fieldX, top, w, h), fill);
  d.words("Words", { x: side === "left" ? X : fieldX + 56, y: top + 24, w: w - X - 56, h: h - 48 }, items, { on: fill, style, bold, ruled: true, ladder, role: "body" });
  if (side === "left") photo(d, box(w, top, STAGE.w - w, h), picture, at);
  return top;
}

/** A photograph across the slide, and the points side by side on the field under it. */
export function underPhoto(d, s, picture, items, { h, fill = "navy", ladder = [34, 32, 30, 28], at, first = false } = {}) {
  const top = open(d, s, { design: "photo-across" });
  const gap = 56;
  const cols = across(items.length, X, 0, W, 10, gap);
  const lists = items.map(item => paragraphs(item));
  const size = ladder.find(step => Math.max(...lists.map(list => blockHeight(list, step, cols[0].w))) <= 5 * step) ?? ladder.at(-1);
  const wordsH = Math.max(...lists.map((list, i) => blockHeight(list, size, certainWidth(list, size, cols[i].w)))) + 4;
  const footH = h ? STAGE.h - top - h : Math.max(176, wordsH + 88);
  const y = STAGE.h - footH;
  photo(d, box(0, top, STAGE.w, y - top), picture, at);
  d.field("Field", box(0, y, STAGE.w, footH), fill);
  lists.forEach((list, i) => d.words(`Point ${i + 1}`, { x: cols[i].x, y: y + Math.round((footH - wordsH) / 2), w: cols[i].w }, list, { on: fill, size, bold: first && i === 0, role: i === 0 ? "body" : undefined }));
  // Drawn last, over the edges of the words' own fields.
  for (const col of cols.slice(1)) line(d, box(col.x - gap / 2 - 1, y + 44, 2, footH - 88), lineOn(fill));
  return y;
}

// ---------------------------------------------------------------------------------------------------------------
// Fields of colour

/** The room a field's words have: the slide's margins at its edges, and 56 units inside. */
export function inside(at, { y = 48, foot = 40 } = {}) {
  const left = at.x <= 0 ? X : at.x + 56, right = at.x + at.w >= STAGE.w ? RIGHT : at.x + at.w - 56;
  return { x: left, y: at.y + y, w: right - left, h: at.h - y - foot };
}

/**
 * Fields side by side, from the bar (or `top`) to the foot. Each part is { fill, head, items, w }: a heading at one
 * height across the slide, then its rows. Returns the boxes.
 */
export function sideBySide(d, parts, top, { foot = STAGE.h, headSizes = [48, 44, 40, 36, 32], ladder = [34, 32, 30, 28], most = 150, headH } = {}) {
  const given = parts.reduce((sum, part) => sum + (part.w ?? 0), 0);
  const free = Math.floor((STAGE.w - given) / Math.max(1, parts.filter(part => !part.w).length));
  let x = 0;
  const boxes = parts.map((part, i) => { const w = i === parts.length - 1 ? STAGE.w - x : part.w ?? free; const made = box(x, top, w, foot - top); x += w; return made; });
  const rooms = boxes.map(at => inside(at));
  const headed = parts.some(part => part.head);
  const headSize = headed ? headSizes.find(size => parts.every((part, i) => !part.head || (lineCount(runsOf(strong(part.head)), size, rooms[i].w) <= 2 && widest(part.head, size) <= rooms[i].w))) ?? headSizes.at(-1) : 0;
  const tallest = headed ? headH ?? Math.max(...parts.map((part, i) => (part.head ? blockHeight(paragraphs(strong(part.head)), headSize, rooms[i].w) : 0))) + 4 : 0;
  const listTop = tallest ? tallest + 20 : 0;
  const rowRoom = i => ({ x: rooms[i].x, y: rooms[i].y + listTop, w: rooms[i].w, h: rooms[i].h - listTop });
  const size = ladder.find(step => parts.every((part, i) => !part.items?.length || fits(part.items, step, rowRoom(i)))) ?? ladder.at(-1);
  parts.forEach((part, i) => {
    d.field(`Field ${i + 1}`, boxes[i], part.fill);
    if (part.head) d.words(`Heading ${i + 1}`, { x: rooms[i].x, y: rooms[i].y, w: rooms[i].w }, part.head, { on: part.fill, size: headSize, bold: true });
    if (part.items?.length) d.words(`Words ${i + 1}`, rowRoom(i), part.items, { on: part.fill, ruled: part.items.length > 1, size, most, role: i === 0 ? "body" : i === 1 ? "second" : undefined });
  });
  return boxes;
}
/** The widest word of a heading: it must never be wider than its column. */
const widest = (text, size) => Math.max(...text.split(/\s+/).map(word => textWidth(word, size, 700)));
const fits = (items, size, room) => {
  const lists = items.map(item => paragraphs(item));
  return lists.reduce((sum, list) => sum + blockHeight(list, size, room.w) + (items.length > 1 ? 28 : 4), 0) <= room.h;
};

/** Bands across the slide, one above the other. Each is { fill, head, words, h }: the heading at the left, its words beside it. */
export function stacked(d, bands, top, { foot = STAGE.h, headW = 400, headSizes = [44, 40, 36, 32], ladder = [34, 32, 30, 28], gap = 56 } = {}) {
  const given = bands.reduce((sum, band) => sum + (band.h ?? 0), 0);
  const free = Math.floor((foot - top - given) / Math.max(1, bands.filter(band => !band.h).length));
  const headSize = headSizes.find(size => bands.every(band => !band.head || (blockHeight(paragraphs(strong(band.head)), size, headW) <= (band.h ?? free) - 40 && lineCount(runsOf(strong(band.head)), size, headW) <= 2 && widest(band.head, size) <= headW))) ?? headSizes.at(-1);
  const wordsW = W - headW - gap;
  const size = ladder.find(step => bands.every(band => !band.words || blockHeight(paragraphs(band.words), step, band.head ? wordsW : W) <= (band.h ?? free) - 40)) ?? ladder.at(-1);
  let y = top;
  bands.forEach((band, i) => {
    const h = i === bands.length - 1 ? foot - y : band.h ?? free;
    d.field(`Band ${i + 1}`, box(0, y, STAGE.w, h), band.fill);
    if (band.head) d.words(`Heading ${i + 1}`, { x: X, y: y + 20, w: headW, h: h - 40 }, band.head, { on: band.fill, size: headSize, bold: true, valign: "middle" });
    if (band.words) d.words(`Words ${i + 1}`, { x: band.head ? X + headW + gap : X, y: y + 20, w: band.head ? wordsW : W, h: h - 40 }, band.words, { on: band.fill, size: band.size ?? size, bold: band.bold, valign: "middle", role: i === 0 ? "body" : i === 1 ? "second" : undefined });
    y += h;
  });
}

/** One key point set large on navy, and the points that go with it as rows on a lighter field. */
export function keyPoint(d, s, key, items, { side = "left", w = 560, fill = "navy", rest = "light", keySizes = [60, 56, 52, 48, 44, 40], ladder = [38, 36, 34, 32, 30, 28], style = "body", room, background = "white" } = {}) {
  const top = open(d, s, { design: "key-point", background, room });
  const h = STAGE.h - top;
  const keyBox = box(side === "left" ? 0 : STAGE.w - w, top, w, h), restBox = box(side === "left" ? w : 0, top, STAGE.w - w, h);
  const keyRoom = inside(keyBox), restRoom = inside(restBox, { y: 24, foot: 24 });
  const drawKey = () => {
    d.field("Key field", keyBox, fill);
    const fit = keySizes.filter(size => key.split(/\s+/).every(word => textWidth(word, size, 700) <= keyRoom.w));
    d.words("Key point", keyRoom, key, { on: fill, bold: true, ladder: fit.length ? fit : keySizes, valign: "middle", role: "body" });
  };
  const drawRest = () => {
    d.field("Field", restBox, rest);
    d.words("Points", restRoom, items, { on: rest, style, ruled: true, ladder, role: "second" });
  };
  if (side === "left") { drawKey(); drawRest(); } else { drawRest(); drawKey(); }
  return top;
}
