/**
 * How a content slide of the Toolkit course is composed: fields of colour and photographs that run from the title bar
 * to the slide's edges, with the words set large on them. No slide is a bare page, and slides that follow one another
 * use different compositions (lessons.mjs chooses), while the title bar, the margins and the type stay where they are.
 *
 * Every function draws with the kit's Draw on a 1280 by 720 stage. The words keep to x 80 and x 1200.
 */
import { Draw, across, blockHeight, box, certainWidth, lineCount, paragraphs, runsOf, setHeight, STAGE, textWidth } from "./kit.mjs";
import { counted, viewOf } from "./photos.mjs";

export const X = 80, RIGHT = 1200, W = RIGHT - X;
/** The lowest a slide's words go. */
export const FOOT = 680;
const BAR = 112;
/** The least room between a title's words and what is drawn after them on the bar. */
const CLEAR = 56;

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
/** A hairline that divides a field, as quiet as the rules between the rows of a list: pale on a dark field, blue on a light one. */
const divide = (d, at, fill) => line(d, at.w < at.h ? { ...at, w: 1 } : { ...at, h: 1 }, fill === "navy" || fill === "blue" ? "line" : "blue");

export function line(d, at, colour) { return d.deco("Line", at, { shape: "line", outline: colour }); }

/** A photograph across the whole slide is at least this tall, so it holds heads, shoulders and hands. */
const STRIP = 380;

/**
 * A photograph in its place. `at` is the part of its width to centre a tall trim on (left out, the trim holds as many
 * people as it can). A trimmed photograph needs its own description of what is left in view: `alt`, or `same` where
 * everything the photograph's own description names is still there. The build stops where an edge runs through
 * someone's head, where the description counts more or fewer people than are in view, and where a photograph across the
 * slide is only a thin strip.
 */
export function photo(d, place, picture, { at, alt, same = false, name = "Photograph" } = {}) {
  // A photograph that came with a finished course keeps the place it was held in there, and its own description.
  if (picture.kept) return d.picture(name, place, picture.id, { alt: picture.alt, focus: picture.kept, role: "picture" });
  const view = viewOf(picture, place.w, place.h, at);
  const wrong = why => { throw new Error(`${d.id}: ${picture.src.split("/").at(-1)} (${place.w} by ${place.h}) ${why}`); };
  if (view.cut) wrong(`cuts ${view.cut} of its heads at an edge.`);
  if (place.w >= STAGE.w && place.h < STRIP) wrong(`is a thin strip: give it ${STRIP} or more.`);
  if (!alt && !same && view.shown < 0.9) wrong("is trimmed: say what is left in view.");
  const words = alt ?? picture.alt, count = counted(words);
  if (count !== undefined && count !== view.people) wrong(`shows ${view.people} people, and its description says ${count}: ${words}`);
  return d.picture(name, place, picture.id, { alt: words, focus: view.focus, role: "picture" });
}

/**
 * The title in its navy bar. `design` and `background` name the engine's design the slide is drawn on. `room` keeps
 * the end of the bar free for something drawn on it. Returns the y where the bar ends.
 */
export function open(d, s, { design = "title-and-text", background = "white", room = 0 } = {}) {
  d.design = design;
  d.background = background;
  // The title's box has the slide's margin at both ends, so it reaches under the marks, and its words end `CLEAR` before them.
  const w = STAGE.w - room;
  // The bar grows for a second line. Whether a title takes one is measured with almost no margin: the bar only looks taller where it is wrong.
  const lines = lineCount(runsOf(s.title), 48, w - X * 2, 700, 700, -0.015, 1.005);
  const h = lines <= 1 ? BAR : lines === 2 ? 152 : 208;
  d.title(box(0, 0, w, h));
  if (room) d.field("Bar", box(w - 2, 0, STAGE.w - w + 2, h), "navy");
  return h;
}

/** Where a slide stands in a set, as marks at the end of the title bar: numbers for steps, plain squares for a set in no order. */
const MARK = 44;
export const marksRoom = count => count * MARK + (count - 1) * 12 + CLEAR;
export function marks(d, barH, { count, now, done = [], numbered = false, says }) {
  const width = count * MARK + (count - 1) * 12;
  const y = Math.round((barH - MARK) / 2);
  d.readAfterTitle(d.described("Place", box(RIGHT - width, y, width, MARK), says));
  for (let i = 0; i < count; i++) {
    const here = now.includes(i), past = done.includes(i);
    const at = box(RIGHT - width + i * (MARK + 12), y, MARK, MARK);
    const look = here ? { fill: "white" } : past ? { fill: "light" } : { fill: "navy", outline: "white", stroke: 2 };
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

/** What a lesson covers: a tall part of its photograph, `w` wide, and the goals beside it. */
export function goals(d, s, picture, { w = 480, ...trim } = {}) {
  const top = open(d, s, { design: "photo-and-list", background: "light" });
  photo(d, box(0, top, w, STAGE.h - top), picture, trim);
  const { style, items } = listOf(s.on_screen), x = w + 64;
  d.words("Goals", { x, y: top + 24, w: RIGHT - x, h: STAGE.h - top - 48 }, items, { on: "light", style, ruled: true, ladder: [44, 40, 36, 32, 30], role: "body" });
}

/** What to keep from a lesson: the points on navy, and a tall photograph at the end. */
export function summary(d, s, picture, trim) {
  const top = open(d, s, { design: "words-on-navy" });
  const w = 416;
  d.field("Field", box(0, top, STAGE.w - w, STAGE.h - top), "navy");
  d.words("Points to keep", { x: X, y: top + 24, w: STAGE.w - w - X - 56, h: STAGE.h - top - 48 }, s.on_screen, { on: "navy", style: "list", ruled: true, ladder: [40, 36, 32, 30, 28], role: "body" });
  photo(d, box(STAGE.w - w, top, w, STAGE.h - top), picture, trim);
}

/** What to do with one's own work: a sheet of rows, each with an open box. */
export function yourTurn(d, s) {
  const top = open(d, s, { background: "light" });
  d.field("Sheet edge", box(X, top + 48, 16, STAGE.h - top - 96), "navy");
  d.field("Sheet", box(X + 16, top + 48, W - 16, STAGE.h - top - 96), "white");
  d.words("Things to do", { x: X + 72, y: top + 76, w: W - 72 - 56, h: STAGE.h - top - 152 }, s.on_screen, { on: "white", style: "list", ruled: true, marks: "box", ladder: [40, 36, 32, 30], role: "body" });
}

// ---------------------------------------------------------------------------------------------------------------
// Words with a photograph

/** Words on a field beside a photograph, both as tall as the slide under its bar. */
export function besidePhoto(d, s, picture, items, { side = "left", w = 576, fill = "navy", ladder = [38, 36, 34, 32, 30, 28], at, alt, same, style = "body", bold = false, ...options } = {}) {
  const top = open(d, s, { design: "words-on-navy", background: fill === "light" ? "light" : "white", ...options });
  const h = STAGE.h - top;
  const fieldX = side === "left" ? 0 : STAGE.w - w;
  if (side === "right") photo(d, box(0, top, STAGE.w - w, h), picture, { at, alt, same });
  d.field("Field", box(fieldX, top, w, h), fill);
  d.words("Words", { x: side === "left" ? X : fieldX + 56, y: top + 24, w: w - X - 56, h: h - 48 }, items, { on: fill, style, bold, ruled: true, ladder, role: "body" });
  if (side === "left") photo(d, box(w, top, STAGE.w - w, h), picture, { at, alt, same });
  return top;
}

/** A photograph across the slide, and the points side by side on the field under it. */
export function underPhoto(d, s, picture, items, { h, fill = "navy", ladder = [34, 32, 30, 28], first = false, alt, same, ...options } = {}) {
  const top = open(d, s, { design: "photo-across", ...options });
  const gap = 56;
  const cols = across(items.length, X, 0, W, 10, gap);
  const lists = items.map(item => paragraphs(item));
  // The words are as large as they can be while the photograph keeps its height.
  const most = STAGE.h - top - (h ?? STRIP);
  const heightAt = step => Math.max(...lists.map((list, i) => setHeight(strongIf(list, first && i === 0), step, cols[i].w)));
  const size = ladder.find(step => heightAt(step) + 64 <= most) ?? ladder.at(-1);
  const wordsH = heightAt(size);
  const footH = h ? most : Math.min(most, Math.max(176, wordsH + 88));
  const y = STAGE.h - footH;
  photo(d, box(0, top, STAGE.w, y - top), picture, { alt, same });
  d.field("Field", box(0, y, STAGE.w, footH), fill);
  lists.forEach((list, i) => d.words(`Point ${i + 1}`, { x: cols[i].x, y: y + Math.round((footH - wordsH) / 2), w: cols[i].w }, list, { on: fill, size, bold: first && i === 0, role: i === 0 ? "body" : undefined }));
  // Drawn last, over the edges of the words' own fields.
  for (const col of cols.slice(1)) divide(d, box(col.x - gap / 2 - 1, y + Math.round((footH - wordsH) / 2), 2, wordsH), fill);
  return top;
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
 * height across the slide, then its rows. Each row starts at one height across the slide too, whatever its words take,
 * so the parts read across. No row is taller than `most`. Returns the boxes.
 */
export function sideBySide(d, parts, top, { foot = STAGE.h, headSizes = [48, 44, 40, 36, 32], headLines = 2, ladder = [40, 38, 36, 34, 32, 30, 28], most = 150 } = {}) {
  const given = parts.reduce((sum, part) => sum + (part.w ?? 0), 0);
  const free = Math.floor((STAGE.w - given) / Math.max(1, parts.filter(part => !part.w).length));
  let x = 0;
  const boxes = parts.map((part, i) => { const w = i === parts.length - 1 ? STAGE.w - x : part.w ?? free; const made = box(x, top, w, foot - top); x += w; return made; });
  const rooms = boxes.map(at => inside(at));
  const headed = parts.some(part => part.head);
  const headSize = headed ? headSizes.find(size => parts.every((part, i) => !part.head || (lineCount(runsOf(strong(part.head)), size, rooms[i].w) <= headLines && widest(part.head, size) <= rooms[i].w))) ?? headSizes.at(-1) : 0;
  const headH = headed ? Math.max(...parts.map((part, i) => (part.head ? setHeight(strongIf(part.head, true), headSize, rooms[i].w) : 0))) + (headSize >= 60 ? 32 : 24) : 0;
  const rows = Math.max(...parts.map(part => part.items?.length ?? 0)), room = rooms[0].h - headH;
  const tall = size => Array.from({ length: rows }, (_, row) => Math.max(...parts.map((part, i) => (part.items?.[row] ? setHeight(paragraphs(part.items[row]), size, rooms[i].w) : 0))));
  const sum = list => list.reduce((a, b) => a + b, 0);
  // The words under a heading are never larger than the heading.
  const size = ladder.find(step => (!headed || step <= headSize) && sum(tall(step)) + 48 * (rows - 1) <= room) ?? ladder.at(-1);
  const heights = tall(size), air = Math.max(48, (Math.min(room, most * rows) - sum(heights)) / rows);
  parts.forEach((part, i) => {
    d.field(`Field ${i + 1}`, boxes[i], part.fill);
    if (part.head) d.words(`Heading ${i + 1}`, { x: rooms[i].x, y: rooms[i].y, w: rooms[i].w }, part.head, { on: part.fill, size: headSize, bold: true });
    let y = rooms[i].y + headH;
    const lines = [];
    (part.items ?? []).forEach((words, row) => {
      if (row) lines.push(box(rooms[i].x, y - air / 2 - 1, rooms[i].w, 2));
      d.words(`Words ${i + 1}, row ${row + 1}`, { x: rooms[i].x, y, w: rooms[i].w }, words, { on: part.fill, size, role: row ? undefined : i === 0 ? "body" : i === 1 ? "second" : undefined });
      y += heights[row] + air;
    });
    // Drawn last, over the edges of the words' own fields.
    for (const at of lines) divide(d, at, part.fill);
  });
  return boxes;
}
/** The widest word of a heading: it must never be wider than its column. */
const widest = (text, size) => Math.max(...text.split(/\s+/).map(word => textWidth(word, size, 700)));

/** Bands across the slide, one above the other. Each is { fill, head, words, h }: the heading at the left, its words beside it. */
export function stacked(d, bands, top, { foot = STAGE.h, headW = 400, headSizes = [44, 40, 36, 32], ladder = [34, 32, 30, 28], gap = 56 } = {}) {
  const turn = d.inTurn(bands.map(band => band.fill));
  bands = bands.map((band, i) => ({ ...band, fill: turn[i] }));
  const given = bands.reduce((sum, band) => sum + (band.h ?? 0), 0);
  const free = Math.floor((foot - top - given) / Math.max(1, bands.filter(band => !band.h).length));
  const headSize = headSizes.find(size => bands.every(band => !band.head || (blockHeight(paragraphs(strong(band.head)), size, headW) <= (band.h ?? free) - 52 && lineCount(runsOf(strong(band.head)), size, headW) <= 2 && widest(band.head, size) <= headW))) ?? headSizes.at(-1);
  const wordsW = W - headW - gap;
  const size = ladder.find(step => bands.every(band => !band.words || blockHeight(strongIf(band.words, band.bold), step, band.head ? wordsW : W) <= (band.h ?? free) - 52)) ?? ladder.at(-1);
  let y = top;
  bands.forEach((band, i) => {
    const h = i === bands.length - 1 ? foot - y : band.h ?? free;
    d.field(`Band ${i + 1}`, box(0, y, STAGE.w, h), band.fill);
    if (band.head) d.words(`Heading ${i + 1}`, { x: X, y: y + 24, w: headW, h: h - 48 }, band.head, { on: band.fill, size: headSize, bold: true, valign: "middle" });
    if (band.words) d.words(`Words ${i + 1}`, { x: band.head ? X + headW + gap : X, y: y + 24, w: band.head ? wordsW : W, h: h - 48 }, band.words, { on: band.fill, size: band.size ?? size, bold: band.bold, valign: "middle", role: i === 0 ? "body" : i === 1 ? "second" : undefined });
    y += h;
  });
}

/** One key point set large on navy, and the points that go with it as rows on a lighter field. */
export function keyPoint(d, s, key, items, { background = "white", room, ...options } = {}) {
  const top = open(d, s, { design: "key-point", background, room });
  keyAndRest(d, top, key, items, options);
  return top;
}

/** The same under a title that is already drawn, from `top` down to `foot`. */
export function keyAndRest(d, top, key, items, { side = "left", w = 560, foot = STAGE.h, fill = "navy", rest = "light", keySizes = [60, 56, 52, 48, 44, 40], ladder = [40, 38, 36, 34, 32, 30, 28], style = "body", keyBold = true, most, keyLast = false } = {}) {
  const h = foot - top;
  const keyBox = box(side === "left" ? 0 : STAGE.w - w, top, w, h), restBox = box(side === "left" ? w : 0, top, STAGE.w - w, h);
  const keyRoom = inside(keyBox), restRoom = inside(restBox, { y: 24, foot: 24 });
  const drawKey = () => {
    d.field("Key field", keyBox, fill);
    const fit = keySizes.filter(size => key.split(/\s+/).every(word => textWidth(word, size, 700) <= keyRoom.w));
    d.words("Key point", keyRoom, key, { on: fill, bold: keyBold, ladder: fit.length ? fit : keySizes, valign: "middle", role: "body" });
  };
  const drawRest = () => {
    d.field("Field", restBox, rest);
    d.words("Points", restRoom, items, { on: rest, style, ruled: true, ladder, most, role: "second" });
  };
  // The key point is read first on either side, unless it closes the slide.
  for (const draw of keyLast ? [drawRest, drawKey] : [drawKey, drawRest]) draw();
}

/**
 * One thought on navy, set as large as it goes, with the title small at the top and nothing else. It stands at the
 * slide's foot. The first line is the largest, unless the lines are `equal`.
 */
export function statement(d, s, { sizes = [200, 184, 168, 160, 152, 144, 136, 128, 120, 112, 104, 96, 88, 80, 72, 64, 56], equal = false } = {}) {
  d.design = "statement";
  d.background = "navy";
  d.title(box(X, 72, W, 96));
  const foot = 656, room = foot - 208, gap = equal ? 16 : 28;
  const [first, ...more] = s.on_screen;
  const restW = equal ? W : W - 160;
  const under = size => more.reduce((sum, text) => sum + gap + setHeight(strongIf(text, equal), size, restW), 0);
  // The lines after the first are as large as they can be while the first still has more than half the room.
  const small = equal ? 0 : [52, 48, 44, 40, 36].find(size => under(size) <= room * 0.45) ?? 36;
  const size = sizes.find(step => [first, ...(equal ? more : [])].every(text => widest(text, step) <= W) && setHeight(strongIf(first, true), step, W) + under(equal ? step : small) <= room) ?? sizes.at(-1);
  const rest = equal ? size : small;
  let y = foot - under(rest) - setHeight(strongIf(first, true), size, W);
  const main = d.words("Statement", { x: X, y, w: W }, first, { on: "navy", size, bold: true, role: "body" });
  y = main.y + setHeight(strongIf(first, true), size, W) + gap;
  for (const [i, text] of more.entries()) {
    d.words(`Line ${i + 2}`, { x: X, y, w: restW }, text, { on: "navy", size: rest, bold: equal });
    y += setHeight(strongIf(text, equal), rest, restW) + gap;
  }
}

/**
 * Fields that each hold one thought in large bold type: side by side (`cols` of them in a row), the words at the
 * `valign` of each. Each part is { fill, words } and, where the thoughts carry a label, { head }. `widths` sets columns
 * that are not equal, and `tops` how far below the first line each field starts.
 */
export function thoughts(d, parts, top, { cols = parts.length, foot = STAGE.h, ladder = [52, 48, 44, 40, 38, 36, 34, 32], bold = true, valign = "middle", tops, widths } = {}) {
  const rows = Math.ceil(parts.length / cols);
  const across = widths ?? Array.from({ length: cols }, (_, i) => (i === cols - 1 ? STAGE.w - i * Math.floor(STAGE.w / cols) : Math.floor(STAGE.w / cols)));
  const h = Math.floor((foot - top) / rows);
  const boxes = parts.map((_, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const y = top + row * h + (tops?.[i] ?? 0);
    return box(across.slice(0, col).reduce((a, b) => a + b, 0), y, across[col], (row === rows - 1 ? foot : top + (row + 1) * h) - y);
  });
  const labels = parts.some(part => part.head) ? Math.max(...parts.map((part, i) => blockHeight(strongIf(part.head ?? " ", false), 34, inside(boxes[i]).w))) + 28 : 0;
  const rooms = boxes.map(at => inside(at, { y: 40, foot: 40 })).map(room => ({ ...room, y: room.y + labels, h: room.h - labels }));
  const size = ladder.find(step => parts.every((part, i) => widest(part.words, step) <= rooms[i].w && blockHeight(strongIf(part.words, bold), step, rooms[i].w) <= rooms[i].h)) ?? ladder.at(-1);
  const fills = d.inTurn(parts.map(part => part.fill), cols);
  parts = parts.map((part, i) => ({ ...part, fill: fills[i] }));
  boxes.forEach((at, i) => d.field(`Field ${i + 1}`, at, parts[i].fill));
  parts.forEach((part, i) => {
    if (part.head) d.words(`Label ${i + 1}`, { x: rooms[i].x, y: rooms[i].y - labels, w: rooms[i].w }, part.head, { on: part.fill, size: 34 });
    d.words(`Words ${i + 1}`, rooms[i], part.words, { on: part.fill, size, bold, valign, role: i === 0 ? "body" : i === 1 ? "second" : undefined });
  });
  return boxes;
}
const strongIf = (words, bold) => paragraphs(bold && typeof words === "string" ? strong(words) : words);

/** What people say, and the answer to it: each pair on its own band or field, the answer in bold. */
export function answers(d, pairs, places, { quote = [36, 34, 32, 30, 28], answer = [44, 40, 38, 36, 34, 32], gap = 24 } = {}) {
  const rooms = places.map(at => inside(at.at, { y: 28, foot: 28 }));
  const fit = (list, ladder, share, bold) => ladder.find(size => list.every((text, i) => blockHeight(strongIf(text, bold), size, rooms[i].w) <= rooms[i].h * share)) ?? ladder.at(-1);
  const said = fit(pairs.map(pair => pair[0]), quote, 0.45, false), back = fit(pairs.map(pair => pair[1]), answer, 0.5, true);
  const tall = pairs.map(([words, reply], i) => [setHeight(paragraphs(words), said, rooms[i].w), setHeight(strongIf(reply, true), back, rooms[i].w)]);
  pairs.forEach(([words, reply], i) => {
    const on = places[i].fill, room = rooms[i], [a] = tall[i];
    d.field(`Field ${i + 1}`, places[i].at, on);
    // Pairs side by side start at one height.
    const row = tall.filter((_, k) => places[k].at.y === places[i].at.y), whole = Math.max(...row.map(([first, second]) => first + second)) + gap;
    const y = room.y + (room.h - whole) / 2;
    d.words(`Said ${i + 1}`, { x: room.x, y, w: room.w }, words, { on, size: said, role: i === 0 ? "body" : i === 1 ? "second" : undefined });
    d.words(`Answer ${i + 1}`, { x: room.x, y: y + a + gap, w: room.w }, reply, { on, size: back, bold: true });
  });
}

/** Large buttons on navy, two to a row: each opens the slide it names. `lead` is what the slide says about them, in the first place. */
export function menu(d, s, labels, targets, { lead, cols = Math.min(2, Math.floor(labels.length / 2)) } = {}) {
  const top = open(d, s, { background: Draw.paper ? "light" : "navy" });
  const count = labels.length + (lead ? 1 : 0), gap = 24, rows = Math.ceil(count / cols), room = STAGE.h - top - 96;
  const h = Math.floor((room - gap * (rows - 1)) / rows);
  const place = i => across(cols, X, top + 48 + Math.floor(i / cols) * (h + gap), W, h, gap)[i % cols];
  if (lead) d.words("What to do", place(0), [strong(lead[0]), ...lead.slice(1)], { on: "navy", ladder: [44, 40, 36], valign: "middle", role: "body" });
  labels.forEach((label, i) => d.button(`Open ${label}`, place(i + (lead ? 1 : 0)), label, [{ do: "go-to", slide: targets[i] }], "primary"));
}

/** What to do well, as three or four fields of equal weight, each with one tip in large type. */
export function tips(d, s, { fills = ["navy", "blue", "light", "navy"], items = s.on_screen, ...options } = {}) {
  return thoughts(d, items.map((words, i) => ({ fill: fills[i], words })), open(d, s), { cols: items.length === 4 ? 2 : items.length, ladder: [48, 44, 40, 38, 36, 34], ...options });
}

/** Large numbers down the slide, each on its own band with what it stands for beside it. `start` is the first number, and `w` how wide the bands are. */
export function numbered(d, items, top, { start = 1, foot = STAGE.h, w = STAGE.w, fills = ["navy", "blue", "light"], ladder = [60, 56, 52, 48, 44, 40], number = 176 } = {}) {
  const h = (foot - top) / items.length;
  const size = Math.min(number, Math.floor((h - 56) / 1.08));
  const x = X + Math.round(size * 0.66) + 56, right = w < STAGE.w ? w - 48 : RIGHT;
  const each = ladder.find(step => items.every(text => blockHeight(strongIf(text, true), step, right - x) <= h - 40)) ?? ladder.at(-1);
  items.forEach((text, i) => {
    const y = Math.round(top + i * h), on = fills[i];
    d.field(`Band ${start + i}`, box(0, y, w, Math.round(top + (i + 1) * h) - y), on);
    d.words(`Number ${start + i}`, { x: X, y, w: size * 0.66 + 10, h }, strong(String(start + i)), { on, size, valign: "middle", role: i ? undefined : "body" });
    d.words(`Words ${start + i}`, { x, y, w: right - x, h }, text, { on, size: each, bold: true, valign: "middle", role: i === 1 ? "second" : undefined });
  });
}

/** Thoughts one above the other, each across the slide in large bold type. */
export function bands(d, items, top, { fills = ["navy", "blue", "light", "white"], foot = STAGE.h, ladder = [60, 56, 52, 48, 44, 40, 38, 36] } = {}) {
  return stacked(d, items.map((words, i) => ({ fill: fills[i], words, bold: true })), top, { foot, ladder });
}

/** The parts of a set as tabs under the title bar: the one in view is joined to the field below it. Returns where that field starts. */
export function tabs(d, top, labels, now, { h = 96, open: fill = "light" } = {}) {
  const w = Math.floor(STAGE.w / labels.length);
  d.described("Parts", box(X, top, W, h), `${labels.join(", ")}. This slide is on ${labels[now]}.`);
  const rooms = labels.map((_, i) => { const { x } = inside(box(i * w, top, w, h)); return { x, y: top, w: (i + 1) * w - 32 - x, h }; });
  const size = [36, 34, 32, 30, 28].find(step => labels.every((label, i) => textWidth(label, step, 700) <= rooms[i].w)) ?? 26;
  labels.forEach((label, i) => {
    const at = box(i * w, top, i === labels.length - 1 ? STAGE.w - i * w : w, h), here = i === now;
    d.field(`Tab ${i + 1}`, at, here ? fill : "navy");
    d.words(`Tab ${i + 1} label`, rooms[i], label, { on: here ? fill : "navy", size, bold: here, valign: "middle", skip: true });
    if (i && !here && i - 1 !== now) divide(d, box(at.x - 1, top + 28, 2, h - 56), "navy");
  });
  return top + h;
}

// ---------------------------------------------------------------------------------------------------------------
// People, drawn as a head and shoulders: solid where someone is there, a dashed outline where someone is missing

/** A small person, `h` tall, with their middle at x and their head at y. `on` is the colour they stand on: it closes the shoulders off below. */
export function figure(d, x, y, h, { fill = "navy", on = "light", missing = false, stroke = 4 } = {}) {
  const w = Math.round(h * 0.94), head = Math.round(w * 0.5), middle = y + h;
  const look = missing ? { outline: fill, stroke, dashed: true } : { fill };
  d.deco(missing ? "Missing person’s shoulders" : "Shoulders", box(x - w / 2, middle - w / 2, w, w), { shape: "circle", ...look });
  d.deco("Below the shoulders", box(x - w / 2 - 2, middle, w + 4, w / 2 + 2), { fill: on, stroke: 1 });
  d.deco(missing ? "Missing person’s head" : "Head", box(x - head / 2, y, head, head), { shape: "circle", ...look });
}

/** A person behind a table: the field drawn after them, from `edge` down, hides the lower half of their shoulders. `w` is how wide they are. */
export function behind(d, x, edge, w, { fill = "blue", missing = false } = {}) {
  const head = Math.round(w * 0.5), look = missing ? { outline: "navy", stroke: 5, dashed: true } : { fill };
  d.deco(missing ? "Missing person’s shoulders" : "Shoulders", box(x - w / 2, edge - w / 2, w, w), { shape: "circle", ...look });
  d.deco(missing ? "Missing person’s head" : "Head", box(x - head / 2, edge - w / 2 - head - 6, head, head), { shape: "circle", ...look });
}

/** Points side by side on a field already drawn, in the slide's columns (or in columns as wide as `widths`), with a thin line between them. */
export function columns(d, items, top, { fill = "navy", foot = STAGE.h, ladder = [40, 38, 36, 34, 32, 30], gap = 56, y = 48, bold = false, widths } = {}) {
  const cols = widths ? widths.map((w, i) => ({ x: X + widths.slice(0, i).reduce((sum, each) => sum + each + gap, 0), w })) : across(items.length, X, 0, W, 10, gap);
  const lists = items.map(item => (Array.isArray(item) ? paragraphs(item) : strongIf(item, bold)));
  const room = foot - top - y - 40;
  const size = ladder.find(step => lists.every((list, i) => blockHeight(list, step, certainWidth(list, step, cols[i].w)) + 4 <= room)) ?? ladder.at(-1);
  lists.forEach((list, i) => d.words(`Point ${i + 1}`, { x: cols[i].x, y: top + y, w: cols[i].w, h: room }, list, { on: fill, size, role: i === 0 ? "body" : undefined }));
  for (const col of cols.slice(1)) divide(d, box(col.x - gap / 2 - 1, top + y + 4, 2, foot - top - y - 44), fill);
}

/**
 * Fields that rise or fall like stairs, for things that build on one another or fall away. `tops` is how far each
 * field starts below the first line.
 */
export const stairs = (d, items, top, { up = true, fills = ["navy", "blue", "navy"], step = 136, ...options } = {}) =>
  thoughts(d, items.map((words, i) => ({ fill: fills[i], words })), top, { valign: "top", tops: items.map((_, i) => (up ? items.length - 1 - i : i) * step), ladder: [48, 44, 40, 38], ...options });

/** Fields one below the other, each starting `step` further in than the one above it, for things that follow from one another. */
export function cascade(d, items, top, { fills = ["navy", "blue", "navy"], step = 200, foot = STAGE.h, ladder = [60, 56, 52, 48, 44] } = {}) {
  const h = (foot - top) / items.length;
  const rooms = items.map((_, i) => ({ ...inside(box(i * step, 0, STAGE.w - i * step, h)), y: Math.round(top + i * h) + 24, h: Math.floor(h) - 48 }));
  const size = ladder.find(each => items.every((text, i) => blockHeight(strongIf(text, true), each, rooms[i].w) <= rooms[i].h)) ?? ladder.at(-1);
  items.forEach((words, i) => {
    const y = Math.round(top + i * h);
    d.field(`Field ${i + 1}`, box(i * step, y, STAGE.w - i * step, Math.round(top + (i + 1) * h) - y), fills[i]);
    d.words(`Words ${i + 1}`, rooms[i], words, { on: fills[i], size, bold: true, valign: "middle", role: i === 0 ? "body" : i === 1 ? "second" : undefined });
  });
}

/** A bar chart's bars on a baseline: shapes with no numbers. Each is { h, fill } or { h, open: true } for a dashed outline. */
export function bars(d, at, list, { gap = 24, base = "navy" } = {}) {
  const w = (at.w - gap * (list.length - 1)) / list.length;
  list.forEach((entry, i) => {
    const place = box(at.x + i * (w + gap), at.y + at.h - entry.h, w, entry.h);
    if (entry.open) d.deco("Open bar", place, { outline: entry.fill ?? "navy", stroke: 4, dashed: true });
    else d.field("Bar", place, entry.fill ?? "navy");
  });
  line(d, box(at.x - 16, at.y + at.h - 2, at.w + 32, 4), base);
}

/**
 * A route of stops joined by a line, for steps that follow one another. Each stop is { mark, label, state }: "now" is
 * filled white or navy (whichever stands out on `on`), "done" is filled blue, and a stop still to come is an outline.
 * The labels sit under the stops. Returns the y under the lowest label.
 */
export function route(d, { x = X, y, w = W, on = "light", size = 72, label = 28 }, stops, says) {
  const ink = on === "navy" ? "white" : "navy";
  // With labels each stop has an equal column; without them the last stop ends at the right margin.
  const each = stops.some(stop => stop.label) ? w / stops.length : (w - size) / (stops.length - 1);
  const lists = stops.map(stop => (stop.label ? paragraphs(stop.state === "now" ? strong(stop.label) : stop.label) : null));
  const tall = Math.max(0, ...lists.map(list => (list ? blockHeight(list, label, each - 12) : 0)));
  d.described("Route", box(x, y, w, size + (tall ? tall + 16 : 0)), says);
  line(d, box(x + size / 2, y + size / 2 - 2, each * (stops.length - 1), 4), ink);
  stops.forEach((stop, i) => {
    const look = stop.state === "now" ? { fill: ink } : stop.state === "done" ? { fill: "blue" } : { fill: on, outline: ink, stroke: 4 };
    // A stop with no mark is where the route ends: solid, with a disc in it.
    if (stop.mark) d.mark(`Stop ${i + 1}`, box(x + i * each, y, size, size), strong(stop.mark), { ...look, size: Math.round(size * 0.47) });
    else for (const [inset, fill] of [[0, ink], [size * 0.3, on]]) d.deco("The end", box(x + i * each + inset, y + inset, size - inset * 2, size - inset * 2), { shape: "circle", fill });
    if (lists[i]) d.text(`Stop ${i + 1} label`, box(x + i * each, y + size + 14, each - 12, tall + 2), lists[i], { size: label, skip: true });
  });
  return y + size + (tall ? tall + 16 : 0);
}

/**
 * A plan as a table: a column for each thing an action needs. A column is { label, full }: a solid bar in every row
 * where it is written down, and a dashed outline where it is still missing; `full` is true, or a list with one answer
 * for each row: true, false, or "now" for what has just been filled in. `first` gives the first column its words.
 */
export function plan(d, at, columns, says, { rows = 4, first, head = 30, words = 32 } = {}) {
  const widths = first ? [at.w * 0.34, ...columns.slice(1).map(() => (at.w * 0.66) / (columns.length - 1))] : columns.map(() => at.w / columns.length);
  const headH = 76, rowH = (at.h - headH) / rows;
  // Every heading keeps clear of the one beside it, all at one size.
  const headSize = [head, 28, 26, 24].find(size => size <= head && columns.every((column, i) => textWidth(column.label, size, 700) <= widths[i] - 12)) ?? 24;
  if (says) d.described("Plan", at, says);
  d.field("Plan sheet", at, "white");
  d.deco("Plan head", box(at.x, at.y, at.w, headH), { fill: "navy", stroke: 1 });
  let x = at.x;
  columns.forEach((column, i) => {
    d.mark(column.label, box(x, at.y, widths[i], headH), strong(column.label), { shape: "rectangle", fill: "navy", size: headSize });
    for (let row = 0; row < rows; row++) {
      const y = at.y + headH + row * rowH;
      if (first && i === 0) d.text(`Action ${row + 1}`, box(x + 28, y + (rowH - words * 1.3) / 2, widths[i] - 32, words * 1.3 + 2), first[row], { size: words, skip: true });
      else if (Array.isArray(column.full) ? column.full[row] : column.full) {
        const now = Array.isArray(column.full) && column.full[row] === "now", h = now ? Math.min(56, rowH - 20) : 28;
        d.deco(now ? "Just filled in" : "Filled in", box(x + (now ? 20 : 24), y + (rowH - h) / 2, widths[i] - (now ? 40 : 48), h), { fill: now ? "navy" : "blue", stroke: 1 });
      } else { const h = Math.min(48, rowH - 20); d.deco("Missing", box(x + 20, y + (rowH - h) / 2, widths[i] - 40, h), { outline: "navy", stroke: 4, dashed: true }); }
    }
    x += widths[i];
  });
  for (let row = 1; row < rows; row++) line(d, box(at.x, at.y + headH + row * rowH - 1, at.w, 2), "line");
}
