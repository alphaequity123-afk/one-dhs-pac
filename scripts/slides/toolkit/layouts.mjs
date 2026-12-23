/**
 * The layouts of the Toolkit slide course: one function for each kind of storyboard slide, and the parts the
 * "designed" slides share. Each takes a Draw (kit.mjs) and a storyboard slide and puts objects on it.
 *
 * The words on a slide are the storyboard's: its title, its on-screen lines, its practice content and the labels its
 * "visual" description names. Drawings are made of the format's own shapes and are described for screen readers.
 */
import { across, bar, blockHeight, box, certainWidth, fitSize, frameBox, lead, lineCount, LINE, paragraphs, planPoints, plate, plateText, points, rule, runsOf, strip, strongIf, tag, textWidth, track } from "./kit.mjs";

export const X = 80, W = 1120, RIGHT = 1200, BOTTOM = 688;

const strong = text => `**${text}**`;
const states = (now = [], done = []) => i => (now.includes(i) ? "now" : done.includes(i) ? "done" : "later");
const list = words => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0] ?? "");

/** What a strip or track shows, in words (a description holds at most 300 characters). */
function told(kind, labels, now = [], done = []) {
  const parts = [`${kind}: ${labels.join(", ")}.`];
  if (now.length) parts.push(`In view now: ${list(now.map(i => labels[i]))}.`);
  if (done.length) parts.push(`Already covered: ${list(done.map(i => labels[i]))}.`);
  while (parts.join(" ").length > 300 && parts.length > 1) parts.pop();
  if (parts.join(" ").length > 300) return `${kind}. In view now: ${list(now.map(i => labels[i]))}.`.slice(0, 300);
  return parts.join(" ");
}

/** The room the player's "Optional practice" label takes at the end of a practice slide's title bar. */
const TAG_ROOM = 280;

/** The title in its bar. Returns the y below the bar. */
export function frame(d, s, { practice = false } = {}) {
  // A title is 48 units at a line height of 1.12: two lines need 108 units and three need 162, with room above and below.
  const lines = lineCount(runsOf(s.title), 48, W - (practice ? TAG_ROOM : 0), 700, 700, -0.015);
  const h = lines <= 1 ? (practice ? 96 : 112) : lines === 2 ? 152 : 208;
  d.title(box(0, 0, 1280, h));
  return h;
}

/**
 * Points as the engine's ruled list. The words are as large as the room allows, one size for the whole list, and the
 * rows share the height between hairlines: a row is never taller than `most`, so a short list stays a list.
 * Returns the y below the last row.
 */
function ruled(d, items, at, { ladder = [40, 36, 32, 30, 28], numbered = false, start, name = "Points", role = "body", most = 176 } = {}) {
  const style = numbered ? "numbered" : "list";
  const lists = items.map(text => (typeof text === "string" ? { style, runs: runsOf(text) } : { style, ...text }));
  // A row's words start after its mark: a square, or the number at half as large again.
  const inset = size => (numbered ? 2.35 * size : 1.06 * size);
  const heightOf = (entry, size) => lineCount(entry.runs, size, at.w - inset(size)) * size * LINE + 28;
  const size = ladder.find(candidate => lists.every(entry => heightOf(entry, candidate) <= at.h / lists.length)) ?? ladder.find(candidate => lists.reduce((sum, entry) => sum + heightOf(entry, candidate), 0) <= at.h) ?? ladder.at(-1);
  const h = Math.min(at.h, Math.max(most * lists.length, Math.ceil(lists.reduce((sum, entry) => sum + heightOf(entry, size), 0))));
  d.text(name, box(at.x, at.y, at.w, h), lists, { size, ruled: true, start, role });
  return at.y + h;
}

// ---------------------------------------------------------------------------------------------------------------
// Parts

/** Cards across a row, each with fitted words. `items` are strings or paragraph lists. */
function cardRow(d, items, x, y, w, h, { tone = "pale", topBar = "navy", align, ladder = [30, 28, 26, 24], gap = 24, bold = false, top = false, name = "Card", tones, skipWhen, among } = {}) {
  const boxes = across(items.length, x, y, w, h, gap);
  // One size for the whole row, so the cards read as a set.
  const pad = 24;
  const size = Math.min(...items.map(item => fitSize(strongIf(paragraphs(item), bold), boxes[0].w - pad * 2, h - 40 - (topBar ? 10 : 0), ladder)));
  // Cards with a number or a heading over their words start at the same line across the row.
  // `among` is every card of a grid, when this row is one of several: all rows then start at the same line.
  const lists = (among ?? items).map(item => strongIf(paragraphs(item), bold));
  const blockH = lists.some(list => list.length > 1) ? Math.max(...lists.map(list => blockHeight(list, size, certainWidth(list, size, boxes[0].w - pad * 2)) + 4)) : undefined;
  items.forEach((item, i) => plateText(d, `${name} ${i + 1}`, boxes[i], item, { tone: tones ? tones[i] : tone, topBar: Array.isArray(topBar) ? topBar[i] : topBar, align, ladder: [size], bold, top, blockH, skip: skipWhen?.(i) }));
  return y + h;
}

/** Stacked rows, each a plate with a navy edge. Returns the y below the last. */
function rowCards(d, items, x, y, w, h, { ladder = [30, 28, 26, 24], gap = 16, edge = "navy", tone = "pale", name = "Row", most = 112 } = {}) {
  const lists = items.map(item => paragraphs(item));
  const inner = w - 28 - 36;
  let size = ladder.at(-1), heights = [];
  for (const candidate of ladder) {
    heights = lists.map(l => Math.max(72, blockHeight(l, candidate, inner) + 36));
    size = candidate;
    if (heights.reduce((a, b) => a + b, 0) + gap * (items.length - 1) <= h) break;
  }
  const spare = h - heights.reduce((a, b) => a + b, 0) - gap * (items.length - 1);
  const extra = Math.max(0, Math.min(Math.floor(spare / items.length), most - Math.max(...heights)));
  let top = y;
  lists.forEach((l, i) => {
    const rowH = heights[i] + extra;
    plate(d, `${name} ${i + 1} card`, box(x, top, w, rowH), tone);
    bar(d, `${name} ${i + 1} edge`, box(x, top, 10, rowH), edge);
    const textH = blockHeight(l, size, inner) + 4;
    d.text(`${name} ${i + 1}`, box(x + 36, top + Math.round((rowH - textH) / 2), inner, textH), l, { size });
    top += rowH + gap;
  });
  return top - gap;
}

/** Columns: each a card with a strong heading (optional) and its lines. */
function columns(d, cols, x, y, w, h, { tone = "pale", topBars, ladder = [34, 32, 30, 28, 26, 24], gap = 32, least = 200, after = 0 } = {}) {
  const lists = cols.map(col => [...(col.head ? [{ style: "body", runs: [{ text: col.head, strong: true }] }] : []), ...paragraphs(col.lines)]);
  const inner = across(cols.length, x, y, w, h, gap)[0].w - 72;
  const size = Math.min(...lists.map(l => fitSize(l, inner, h - after - 82, ladder)));
  // As tall as the longest column's words need, and set in the middle of the room there is.
  const need = Math.max(...lists.map(l => blockHeight(l, size, certainWidth(l, size, inner)))) + 82;
  const cardH = Math.min(h - after, Math.max(least, need));
  const top = y + Math.round((h - after - cardH) * 0.4);
  const boxes = across(cols.length, x, top, w, cardH, gap);
  lists.forEach((l, i) => plateText(d, `Column ${i + 1}`, boxes[i], l, { tone: cols[i].tone ?? tone, topBar: topBars ? topBars[i] : "navy", ladder: [size], pad: 36, padY: 30, top: true }));
  return top + cardH;
}

/** A numbered strong first line: "1" then the words. */
const numbered = (n, words) => [{ style: "body", runs: [{ text: String(n), strong: true }] }, ...paragraphs(words)];

/** A drawing beside the points: `draw(area)` draws into the given box; the points take the rest. */
function withAside(d, s, draw, { side = "left", asideW = 400, items = s.on_screen, tagText, marker, ladder = [36, 34, 32, 30, 28, 26] } = {}) {
  let y = frame(d, s) + 40;
  if (tagText) y = tag(d, tagText, X, y) + 4;
  const h = BOTTOM - y;
  const pointsW = W - asideW - 56;
  const area = side === "left" ? box(X, y, asideW, h) : box(RIGHT - asideW, y, asideW, h);
  const px = side === "left" ? X + asideW + 56 : X;
  if (side === "left") { draw(area); points(d, items, px, y, pointsW, h, { center: true, marker, ladder }); }
  else { points(d, items, px, y, pointsW, h, { center: true, marker, ladder }); draw(area); }
}

/** A page: a white sheet with ruled lines, as a drawing. */
function page(d, at, description, lines = 5) {
  d.described("Page", at, description);
  d.deco("Sheet", at, { fill: "white", outline: "line" });
  bar(d, "Sheet heading", box(at.x + 32, at.y + 36, Math.round(at.w * 0.5), 14), "light");
  const step = Math.floor((at.h - 110) / lines);
  for (let i = 0; i < lines; i++) rule(d, at.x + 32, at.y + 90 + i * step, at.w - 64 - (i === lines - 1 ? 80 : 0), "line", 6);
}

// ---------------------------------------------------------------------------------------------------------------
// The kinds every lesson has

/**
 * Where to hold a photograph when it is trimmed to a box, so its faces stay whole: the band of faces sits a little
 * above the middle of what is left in view, and there is always a little room over the highest head. Returns a focus
 * for the picture ("50% 12%").
 */
function wideFocus(photo, w, h) {
  const shown = Math.min(1, (h / w) * photo.shape);
  const [top, bottom] = photo.faces;
  const from = Math.max(0, Math.min(1 - shown, top - 0.015, (top + bottom) / 2 - shown * 0.46));
  return `50% ${shown >= 1 ? 50 : Math.round((from / (1 - shown)) * 100)}%`;
}
function tallFocus(photo, w, h) {
  const shown = Math.min(1, (w / h) / photo.shape);
  const from = Math.max(0, Math.min(1 - shown, photo.tall - shown / 2));
  return `${shown >= 1 ? 50 : Math.round((from / (1 - shown)) * 100)}% 50%`;
}

/** The stops of the Toolkit's path, and the lessons whose title names one of them. */
const STOPS = ["Preparation", "1", "2", "3", "4", "5", "6"];
const STOP_OF = { 3: 0, 4: 1, 5: 2, 6: 3, 7: 4, 9: 5, 12: 6 };
const stopName = i => (i === 0 ? "Preparation" : `Step ${i}`);

/**
 * The Toolkit's path on a navy slide: Preparation, then Steps 1 to 6, joined by a line. The stop in view is filled
 * white; the stops still to come have a dashed edge. Its right end sits at `right`; returns nothing.
 */
function pathOnNavy(d, right, y, now) {
  const mark = 40, gap = 18, first = 176;
  const width = first + 6 * (mark + gap);
  let x = right - width;
  d.described("Path", box(x, y, width, mark), `The path of the Toolkit: Preparation, then Steps 1 to 6. This lesson is ${stopName(now)}.`);
  STOPS.forEach((stop, i) => {
    const w = i === 0 ? first : mark;
    if (i > 0) { d.deco(`Join ${i}`, box(x, y + mark / 2 - 1, gap, 2), { shape: "line", outline: "white" }); x += gap; }
    const look = i === now ? { fill: "white" } : { fill: "navy", outline: "white", stroke: 2, dashed: i > now };
    d.mark(`Stop ${stop}`, box(x, y, w, mark), i === now ? strong(stop) : stop, { shape: i === 0 ? "rounded" : "circle", size: 24, ...look });
    x += w;
  });
}

export function cover(d, s, media, closing = false) {
  // The photograph is held at its top: the line on the whiteboard and every face stay in view, and the trim comes
  // off the table.
  const top = closing ? 400 : 456;
  d.picture("Cover picture", box(0, 0, 1280, top), media.cover.id, { alt: media.cover.alt, focus: "50% 0%", role: "picture" });
  if (closing) {
    // The closing words sit beside the title: the title at the left, the four lines as a ruled list at the right.
    d.title(box(X, top + 36, 440, 100));
    const listX = 600, listW = RIGHT - listX;
    const size = [28, 26, 24].find(candidate => s.on_screen.every(text => lineCount(runsOf(text), candidate, listW - 1.1 * candidate) === 1)) ?? 24;
    d.text("Closing lines", box(listX, top + 24, listW, 720 - top - 24 - 28), s.on_screen.map(text => ({ style: "list", runs: runsOf(text) })), { size, ruled: true, role: "subtitle" });
    return;
  }
  d.title(box(X, top + 28, W, 100));
  // Two columns under the title, their first lines on one baseline: what the course is for, and where it starts.
  const y = top + 28 + 100 + 16;
  d.text("Course line", box(X, y, 620, 44), s.on_screen[0], { size: 32, role: "subtitle" });
  d.text("Welcome", box(760, y + 6, RIGHT - 760, 88), [s.on_screen[1], strong(s.on_screen[2])], { size: 26 });
}

export function lessonTitle(d, s, lesson, media) {
  const label = s.on_screen[0], lines = s.on_screen.slice(1);
  const photo = media.photos[lesson];
  const titleLines = lineCount(runsOf(s.title), 48, W, 700, 700, -0.015);
  // The title's lines, then the short rule the player draws under them.
  const titleH = titleLines * 54 + 30;
  // The lines under the title sit side by side: each as wide as its words where they all fit on one line, and in
  // equal columns where they do not.
  const lists = lines.map(text => paragraphs(lead(text)));
  const natural = lists.map(l => Math.ceil(l[0].runs.reduce((sum, run) => sum + textWidth(run.text, 26, run.strong ? 700 : 400), 0)) + 10);
  const natW = natural.reduce((sum, w) => sum + w, 0);
  const gap = [64, 48].find(space => natW + space * (lines.length - 1) <= W);
  const fits = gap !== undefined;
  let at = X;
  const boxes = fits ? natural.map(w => { const made = box(at, 0, w, 10); at += w + gap; return made; }) : across(lines.length, X, 0, W, 10, 48);
  const widths = fits ? natural : lists.map((l, i) => certainWidth(l, 26, boxes[i].w));
  const linesH = lines.length ? Math.max(...lists.map((l, i) => blockHeight(l, 26, widths[i]))) + 4 : 0;
  const footH = 28 + 40 + 12 + titleH + (lines.length ? 14 + linesH : 0) + 36;
  const top = 720 - footH;
  // The last lesson has no photograph of its own: it opens on the cover's, the whole team at the table.
  if (photo) d.picture("Lesson picture", box(0, 0, 1280, top), photo.id, { alt: photo.alt, focus: wideFocus(photo, 1280, top), role: "picture" });
  else d.picture("Lesson picture", box(0, 0, 1280, top), media.cover.id, { alt: media.cover.alt, focus: "50% 0%", role: "picture" });
  let y = top + 28;
  d.text("Lesson label", box(X, y + 2, 320, 36), label, { size: 26 });
  if (lesson in STOP_OF) pathOnNavy(d, RIGHT, y, STOP_OF[lesson]);
  y += 40 + 12;
  d.title(box(X, y, W, titleH));
  y += titleH + 14;
  lists.forEach((l, i) => d.text(`Lesson line ${i + 1}`, box(boxes[i].x, y, widths[i], linesH), l, { size: 26, role: i === 0 ? "subtitle" : undefined }));
}

/**
 * Preparation and Steps 1 to 6 as seven joined markers, for the lesson with no photograph. On the navy title slide
 * the markers are light squares with white words; on a white slide they are rounded cards on a green line.
 */
function toolkitPath(d, at, onNavy) {
  const names = ["Preparation", "Step 1", "Step 2", "Step 3", "Step 4", "Step 5", "Step 6"];
  const says = "The whole Toolkit as seven joined markers, top to bottom: Preparation, then Steps 1 to 6.";
  if (onNavy) {
    const pitch = 76, mark = 28, w = 320;
    const x = at.x + Math.round((at.w - w) / 2), top = at.y + Math.round((at.h - (6 * pitch + mark)) / 2);
    d.described("Toolkit path", box(x, top, w, 6 * pitch + mark), says);
    rule(d, x + mark / 2 - 3, top + mark / 2, 6, "light", 6 * pitch);
    names.forEach((name, i) => {
      const y = top + i * pitch;
      bar(d, `Marker ${i + 1}`, box(x, y, mark, mark), "light");
      d.text(`Marker ${i + 1} words`, box(x + mark + 28, y + Math.round((mark - 34 * LINE) / 2), w - mark - 28, Math.ceil(34 * LINE) + 2), strong(name), { size: 34, skip: true });
    });
    return;
  }
  const pitch = 72, h = 56, w = Math.min(at.w, 340);
  const x = at.x + Math.round((at.w - w) / 2), top = at.y + Math.round((at.h - (6 * pitch + h)) / 2);
  d.described("Toolkit path", box(x, top, w, 6 * pitch + h), says);
  rule(d, x + Math.round(w / 2) - 3, top + 20, 6, "green", 6 * pitch);
  names.forEach((name, i) => {
    const y = top + i * pitch;
    plate(d, `Marker ${i + 1}`, box(x, y, w, h), "done", "rounded");
    d.text(`Marker ${i + 1} words`, box(x + 20, y + Math.round((h - 26 * LINE) / 2), w - 40, Math.ceil(26 * LINE) + 2), strong(name), { size: 26, align: "center", skip: true });
  });
}

export function photo(d, s, lesson, media) {
  const item = media.photos[lesson];
  const titleLines = lineCount(runsOf(s.title), 48, W, 700, 700, -0.015);
  const barH = titleLines > 1 ? 152 : 104;
  const lists = s.on_screen.map(text => paragraphs(text));
  const need = size => lists.reduce((sum, l) => sum + blockHeight(l, size, 1080) + 4, 0) + Math.round(size * 0.45) * (lists.length - 1);
  const size = [32, 30, 28].find(candidate => need(candidate) <= 720 - 300 - barH - 56) ?? 28;
  const picH = Math.min(400, 720 - barH - need(size) - 64);
  const picture = d.picture("Lesson picture", box(0, 0, 1280, picH), item.id, { alt: item.alt, focus: wideFocus(item, 1280, picH), role: "picture" });
  const title = d.title(box(0, picH, 1280, barH));
  // The heading is read first, then the picture, then the points.
  d.order = [title.id, picture.id];
  const top = picH + barH + 30;
  points(d, s.on_screen, X, top, W, 720 - top - 24, { ladder: [size], gapScale: 0.45 });
}

export function photoHalf(d, s, lesson, media) {
  const item = media.photos[lesson];
  const top = frame(d, s);
  d.picture("Lesson picture", box(0, top, 520, 720 - top), item.id, { alt: item.alt, focus: tallFocus(item, 520, 720 - top), role: "picture" });
  points(d, s.on_screen.map(lead), 592, top + 40, 608, BOTTOM - top - 40, { center: true });
}

export function objectives(d, s) {
  const top = frame(d, s) + 40;
  const items = s.on_screen.map(text => text.replace(/^\d+\.\s+/, ""));
  ruled(d, items, box(X, top, W, BOTTOM - top), { numbered: true });
}

export function statement(d, s) {
  const lists = s.on_screen.map(text => paragraphs(text));
  const titleLines = lineCount(runsOf(s.title), 64, W, 700, 700, -0.015);
  // The title's lines, then the short lime rule the player draws under them.
  const titleH = Math.ceil(titleLines * 64 * 1.08) + 30;
  const size = [40, 36, 32].find(candidate => lists.reduce((sum, l) => sum + blockHeight(l, candidate, W) + 6, 0) + 20 * (lists.length - 1) + titleH + 48 <= 592) ?? 32;
  const heights = lists.map(l => blockHeight(l, size, W) + 6);
  const total = titleH + 44 + heights.reduce((a, b) => a + b, 0) + 20 * (lists.length - 1);
  let y = Math.round((720 - total) / 2);
  d.title(box(X, y, W, titleH));
  y += titleH + 44;
  lists.forEach((l, i) => { d.text(`Line ${i + 1}`, box(X, y, W, heights[i]), l, { size, role: i === 0 ? "subtitle" : undefined }); y += heights[i] + 20; });
}

export function summary(d, s) {
  const top = frame(d, s) + 48;
  points(d, s.on_screen, X, top, W, BOTTOM - top, { ladder: [40, 38, 36, 32, 30, 28], center: true });
}

export function yourTurn(d, s) {
  const top = frame(d, s) + 48;
  points(d, s.on_screen, X, top, W, BOTTOM - top, { ladder: [40, 38, 36, 32, 30, 28], center: true, marker: "box", gapScale: 0.8 });
}

export function closing(d, s) {
  const lists = s.on_screen.map(text => paragraphs(text));
  const heights = lists.map(l => blockHeight(l, 34, 1040) + 4);
  const total = 100 + 44 + heights.reduce((a, b) => a + b, 0) + 24 * (lists.length - 1);
  let y = Math.round((720 - total) / 2);
  d.title(box(X, y, W, 100));
  y += 100 + 44;
  points(d, s.on_screen, X, y, W, 720 - y - 40, { ladder: [34], gapScale: 0.7 });
}

export function download(d, s, file) {
  const top = frame(d, s) + 44;
  const sheet = box(X, top, 300, BOTTOM - top);
  page(d, sheet, "A drawing of the planning sheet's first page.", 6);
  const x = X + 300 + 64, w = RIGHT - x;
  d.text("Sheet name", box(x, top + 24, w, 96), strong(s.on_screen[0]), { size: 36 });
  d.text("File kind", box(x, top + 136, w, 44), s.on_screen[1], { size: 30 });
  d.text("File name", box(x, top + 192, w, 40), file.name, { size: 26 });
  plate(d, "How to get it card", box(x, top + 268, w, 150), "light");
  bar(d, "How to get it edge", box(x, top + 268, 10, 150), "navy");
  d.text("How to get it", box(x + 36, top + 292, w - 64, 104), [`To download it, choose **More** above the slide. The file is under **Downloads and links**: ${file.title}.`], { size: 26 });
}

export function credit(d, s) {
  const top = frame(d, s) + 64;
  const text = s.on_screen[0];
  const links = [["incompetech.com", "https://incompetech.com/"], ["creativecommons.org/licenses/by/4.0", "https://creativecommons.org/licenses/by/4.0/"]];
  let runs = [{ text }];
  for (const [words, href] of links) {
    runs = runs.flatMap(run => {
      if (run.href || !run.text.includes(words)) return [run];
      const [before, after] = run.text.split(words);
      return [...(before ? [{ text: before }] : []), { text: words, href }, ...(after ? [{ text: after }] : [])];
    });
  }
  d.text("Credit", box(X, top, W, 200), [{ style: "body", runs }], { size: 30, role: "body" });
}

// ---------------------------------------------------------------------------------------------------------------
// Practice

export function flipCards(d, s) {
  const top = frame(d, s, { practice: true });
  const p = s.practice;
  plate(d, "Practice panel", box(40, top + 24, 1200, 720 - top - 48), "light");
  d.text("Practice label", box(X, top + 48, W, 36), strong(s.on_screen[0]), { size: 26 });
  const y = top + 96;
  d.put({
    kind: "cards", id: d.newId(), name: "Cards", box: box(X, y, W, 720 - 40 - y), prompt: s.on_screen[1],
    cards: p.items.map((front, i) => ({ id: d.newId("c"), front, back: p.feedback[i] })),
  });
}

export function question(d, s) {
  const p = s.practice;
  const top = frame(d, s, { practice: true });
  const choices = p.items.map((text, i) => ({ id: d.newId("q"), text, ...(i + 1 === p.best_choice ? { fits: true } : {}), feedback: p.feedback[i] }));
  d.put({ kind: "question", id: d.newId(), name: "Practice question", box: box(X, top + 24, W, 720 - top - 36), role: "question", question: { type: "choose-one", prompt: p.prompt, choices } });
}

export function sorting(d, s) {
  const p = s.practice;
  const top = frame(d, s, { practice: true });
  const groups = p.categories.map(name => ({ id: d.newId("g"), name }));
  const items = p.items.map((text, i) => ({ id: d.newId("q"), text, group: groups[p.categories.indexOf(p.feedback[i])].id }));
  d.put({ kind: "question", id: d.newId(), name: "Practice sorting", box: box(56, top + 16, 1168, 720 - top - 24), role: "question", question: { type: "sort", prompt: s.on_screen[1], groups, items } });
}

// ---------------------------------------------------------------------------------------------------------------
// Designed slides: the shared layouts

/** Points alone, or under a small tag. */
function pts(d, s, { tagText, items = s.on_screen, marker } = {}) {
  const top = frame(d, s) + 40;
  const options = { ladder: [40, 38, 36, 32, 30, 28], marker };
  const lead = tagText ? 60 + 24 : 0;
  const { total } = planPoints(items, W, BOTTOM - top - lead, options);
  let y = top + Math.round(Math.max(0, BOTTOM - top - lead - total) * 0.4);
  if (tagText) y = tag(d, tagText, X, y) + 24;
  points(d, items, X, y, W, BOTTOM - y, options);
}

/** A strip of parts across the top with the part in view marked, then the points. */
function stripPts(d, s, labels, { now = [], done = [], kind = "A strip of parts", head, items = s.on_screen, numbered: withNumbers = false, size } = {}) {
  let y = frame(d, s) + 28;
  y = strip(d, labels, X, y, W, states(now, done), told(kind, labels, now, done), { numbered: withNumbers, size }) + 32;
  if (head) {
    d.text("Heading", box(X, y, W, 64), [{ style: "heading", runs: [{ text: head }] }]);
    y += 84;
  }
  points(d, items, X, y, W, BOTTOM - y, { ladder: [38, 36, 34, 32, 30, 28, 26], center: true });
}

/** A track of numbered circles, with the points above or below. */
function trackPts(d, s, count, { now = [], done = [], labels, kind, below = false, items = s.on_screen, last, size = 72, labelSize } = {}) {
  const top = frame(d, s) + 36;
  const names = labels ?? Array.from({ length: count }, (_, i) => String(i + 1));
  const says = told(kind ?? `A row of ${count} numbered circles joined by a line`, names, now, done);
  if (below) {
    const end = track(d, count, X + 24, top, W - 48, states(now, done), says, { labels, last, size, labelSize });
    return end + 36;
  }
  const trackH = size + (labels ? 80 : 0);
  points(d, items, X, top, W, BOTTOM - top - trackH - 40, { center: true, ladder: [38, 36, 34, 32, 30, 28, 26] });
  track(d, count, X + 24, BOTTOM - trackH, W - 48, states(now, done), says, { labels, last, size, labelSize });
  return BOTTOM;
}

/** Buttons that open the slides that follow. With `side`, the lines sit on the left and the buttons down the right. */
function menu(d, s, labels, targets, { cols = labels.length, lines = [], h = 200, side = false } = {}) {
  let y = frame(d, s) + 44;
  if (side) {
    const leftW = 400, x = X + leftW + 56, w = RIGHT - x, gap = 16;
    d.text("Line 1", box(X, y + 8, leftW, 130), [{ style: "heading", runs: [{ text: lines[0] }] }]);
    rule(d, X, y + 8 + Math.ceil(lineCount(runsOf(lines[0]), 48, leftW, 700, 700) * 48 * 1.2) + 20, 96, "green", 6);
    if (lines[1]) d.text("Line 2", box(X, y + 8 + Math.ceil(lineCount(runsOf(lines[0]), 48, leftW, 700, 700) * 48 * 1.2) + 52, leftW, 90), lines[1], { size: 30 });
    const each = Math.floor((BOTTOM - y - gap * (labels.length - 1)) / labels.length);
    labels.forEach((label, i) => d.button(`Open ${label}`, box(x, y + i * (each + gap), w, each), label, [{ do: "go-to", slide: targets[i] }], "secondary"));
    return;
  }
  for (const [i, text] of lines.entries()) {
    const size = i === 0 ? 34 : 28;
    const height = blockHeight(paragraphs(text), size, W) + 6;
    d.text(`Line ${i + 1}`, box(X, y, W, height), i === 0 ? strong(text) : text, { size });
    y += height + 14;
  }
  if (lines.length) y += 14;
  const rows = Math.ceil(labels.length / cols);
  const gap = 24;
  const each = Math.min(h, Math.floor((BOTTOM - y - gap * (rows - 1)) / rows));
  const yy = y + Math.round((BOTTOM - y - each * rows - gap * (rows - 1)) / 2);
  labels.forEach((label, i) => {
    const row = Math.floor(i / cols), col = i % cols;
    const at = across(cols, X, yy + row * (each + gap), W, each, gap)[col];
    d.button(`Open ${label}`, at, label, [{ do: "go-to", slide: targets[i] }], "secondary");
  });
}

/** Rows that open: each row is a button, and its layer shows the row's short point. */
function openRows(d, s, markerText, { rows = s.on_screen, after = [] } = {}) {
  let y = frame(d, s) + 36;
  y = tag(d, markerText, X, y) + 12;
  // A row whose words take two lines is taller, so the "Viewed" mark the player adds still has room under them.
  const gap = 20, leftW = 520;
  const rowH = rows.some(label => lineCount(runsOf(label), 32, leftW - 72, 600, 600) > 1) ? 132 : 96;
  const headLinesOf = label => lineCount(runsOf(label), 36, W - leftW - 56 - 48 - 130, 700, 700);
  const area = box(X + leftW + 56, y, W - leftW - 56, 36 + Math.ceil(Math.max(...rows.map(headLinesOf)) * 36 * 1.2) + 24 + 8 + 40);
  const made = rows.map((label, i) => {
    const panel = d.panel(`Row ${i + 1} open`, label, area, () => {
      const headLines = lineCount(runsOf(label), 36, area.w - 48 - 130, 700, 700);
      rule(d, area.x + 28, area.y + 36 + Math.ceil(headLines * 36 * 1.2) + 24, 120, "green", 8);
    });
    return panel;
  });
  rows.forEach((label, i) => {
    d.button(`Row ${i + 1}`, box(X, y + i * (rowH + gap), leftW, rowH), label, [{ do: "show-panel", panel: made[i].id }], "primary");
  });
  let below = y + rows.length * (rowH + gap) + 12;
  if (after.length) points(d, after, X, below, leftW, BOTTOM - below, { ladder: [28, 26, 24] });
}

// ---------------------------------------------------------------------------------------------------------------
// Designed slides, one by one

const go = key => { const [, lesson, place] = /^L(\d+)-S(\d+)$/.exec(key); return `l${String(lesson).padStart(2, "0")}s${String(place).padStart(2, "0")}sl`; };
const SIX = ["1", "2", "3", "4", "5", "6"];
const SECTIONS = ["The DHS guide", "One approach across state government", "What works elsewhere", "What stays with you"];
const EVIDENCE = ["Numbers", "Experience", "Causes"];
const FIVE = ["Break apart", "Story", "Success", "Privacy", "Barrier"];
const FORMAL = ["Tribal Consultation", "Civil Rights", "Labor Relations"];
const PLAN = ["Strategy", "Actions", "Person responsible", "Deadline and resources"];
const ALIGN = ["Equity Policy", "Strategic plan", "What else applies"];
const ALIGN_TIPS = ["Meet before", "Document the fit", "Formal paths stay formal"];
const PROCESS = ["Schedule", "Review", "Formal requirements", "Gaps", "Revise", "Confirm"];
const AREAS = ["Funded?", "Staffed?", "Enforceable?", "Data, reporting and engagement?", "If any answer is no?"];
const LASTING = ["Review funding and staffing", "Identify ongoing data needs", "Check for gaps", "Decide how to address gaps", "Document and act"];

/** Two or three cards with the points shared out between them. */
function shared(d, s, groups, { heads, topBars, tone, below = [], tagText, top: startAt } = {}) {
  let y = startAt ?? frame(d, s) + 40;
  if (tagText) y = tag(d, tagText, X, y) + 8;
  const belowH = below.length ? planPoints(below, W, 200, { ladder: [32, 30, 28, 26], gapScale: 0.55 }).total + 36 : 0;
  const end = columns(d, groups.map((indexes, i) => ({ head: heads?.[i], lines: indexes.map(n => lead(s.on_screen[n])) })), X, y, W, BOTTOM - y, { topBars, tone, after: belowH });
  if (below.length) points(d, below, X, end + 36, W, belowH - 36, { ladder: [32, 30, 28, 26], gapScale: 0.55 });
}

/** Cards across, one per on-screen line, optionally numbered. */
function tiles(d, s, { items = s.on_screen, from = 0, tagText, lines = [], below = [], align = "center", bold = true, h = 240, tone, tones, topBar = "navy" } = {}) {
  let y = frame(d, s) + 44;
  if (tagText) y = tag(d, tagText, X, y) + 8;
  // The lines, the cards and the points below them sit together, a little above the middle.
  const lineHeights = lines.map(text => blockHeight(paragraphs(text), 32, certainWidth(paragraphs(text), 32, W)) + 6);
  const linesH = lineHeights.reduce((sum, height) => sum + height + 28, 0);
  const belowPlan = below.length ? planPoints(below, W, 200, { ladder: [30, 28, 26], gapScale: 0.55 }) : null;
  const belowH = belowPlan ? belowPlan.total + 36 : 0;
  const cardH = Math.min(h, BOTTOM - y - linesH - belowH);
  y += Math.round(Math.max(0, BOTTOM - y - linesH - cardH - belowH) * 0.4);
  lines.forEach((text, i) => {
    d.text("Line", box(X, y, certainWidth(paragraphs(text), 32, W), lineHeights[i]), text, { size: 32 });
    y += lineHeights[i] + 28;
  });
  cardRow(d, items.map((text, i) => (from ? numbered(from + i, text) : text)), X, y, W, cardH, { align, bold: bold && !from, tone, tones, topBar, ladder: [32, 30, 28, 26, 24] });
  if (below.length) points(d, below, X, y + cardH + 36, W, belowH - 36, { ladder: [30, 28, 26], gapScale: 0.55 });
}

/** Cards in a two by two grid. */
function grid(d, s, { items = s.on_screen, from = 0, italic = false, tone } = {}) {
  const y = frame(d, s) + 40;
  const h = Math.floor((BOTTOM - y - 24) / 2);
  const content = items.map((text, i) => (from ? numbered(from + i, text) : italic ? [{ style: "body", runs: [{ text, em: true }] }] : text));
  const size = Math.min(...content.map(item => fitSize(paragraphs(item), 548 - 48, h - 54, [32, 30, 28, 26, 24])));
  cardRow(d, content.slice(0, 2), X, y, W, h, { ladder: [size], bold: !from && !italic, tone, among: content });
  cardRow(d, content.slice(2), X, y + h + 24, W, h, { ladder: [size], bold: !from && !italic, tone, among: content });
}

/** Stacked rows, one per on-screen line. */
function rows(d, s, { items = s.on_screen, apart = false, numbers = false, tagText } = {}) {
  let y = frame(d, s) + 40;
  if (tagText) y = tag(d, tagText, X, y) + 8;
  const main = apart ? items.slice(0, -1) : items;
  const content = main.map((text, i) => (numbers ? `**${i + 1}.** ${text}` : lead(text)));
  const callH = apart ? 104 : 0;
  const end = rowCards(d, content, X, y, W, BOTTOM - y - (apart ? callH + 28 : 0));
  if (apart) plateText(d, "Takeaway", box(X, Math.min(end + 28, BOTTOM - callH), W, callH), strong(items.at(-1)), { tone: "light", ladder: [30, 28, 26, 24], pad: 28 });
}

/** Tiles down the left edge with one in view, and the points on the right with the last set apart. */
function sideTiles(d, s, labels, now) {
  const top = frame(d, s) + 28;
  const leftW = 348, gap = 12;
  const tileH = Math.floor((BOTTOM - top - gap * (labels.length - 1)) / labels.length);
  d.described("Tiles", box(X, top, leftW, BOTTOM - top), told("Five questions down the left edge", labels, [now]));
  labels.forEach((label, i) => {
    const at = box(X, top + i * (tileH + gap), leftW, tileH);
    plate(d, `Tile ${i + 1}`, at, i === now ? "now" : "later", "rounded");
    const text = `${i + 1}. ${label}`;
    const lines = lineCount(runsOf(text), 24, leftW - 40, 700, i === now ? 700 : 400);
    d.text(`Tile ${i + 1} words`, box(at.x + 20, at.y + Math.round((tileH - lines * 24 * LINE) / 2), leftW - 40, Math.ceil(lines * 24 * LINE) + 2), i === now ? strong(text) : text, { size: 24, skip: true });
    if (i === now) bar(d, "Tile in view edge", box(at.x + leftW + 6, at.y + 8, 8, tileH - 16), "green");
  });
  const px = X + leftW + 64, pw = RIGHT - px;
  const main = s.on_screen.slice(0, -1), takeaway = s.on_screen.at(-1);
  const callH = Math.max(96, blockHeight(paragraphs(strong(takeaway)), 28, pw - 56) + 44);
  points(d, main, px, top + 16, pw, BOTTOM - top - callH - 56, { center: true, ladder: [34, 32, 30, 28, 26] });
  plateText(d, "Takeaway", box(px, BOTTOM - callH, pw, callH), strong(takeaway), { tone: "light", ladder: [28, 26, 24], pad: 28 });
}

/** A small two by two grid of numbers at the left, and the card in view open on the right. */
function sideGrid(d, s, now) {
  const top = frame(d, s) + 40;
  const cell = 132, gap = 16;
  const gy = top + Math.round((BOTTOM - top - (cell * 2 + gap)) / 2);
  d.described("Question grid", box(X, gy, cell * 2 + gap, cell * 2 + gap), `Four question cards in a grid, numbered 1 to 4. Card ${now + 1} is open.`);
  for (let i = 0; i < 4; i++) {
    const at = box(X + (i % 2) * (cell + gap), gy + Math.floor(i / 2) * (cell + gap), cell, cell);
    plate(d, `Grid card ${i + 1}`, at, i === now ? "now" : i < now ? "done" : "later");
    d.text(`Grid card ${i + 1} number`, box(at.x, at.y + 38, cell, 56), strong(String(i + 1)), { size: 40, align: "center", skip: true });
  }
  const px = X + cell * 2 + gap + 64, pw = RIGHT - px;
  plate(d, "Open card", box(px, top, pw, BOTTOM - top), "pale");
  bar(d, "Open card edge", box(px, top, pw, 10), "navy");
  points(d, s.on_screen, px + 36, top + 36, pw - 72, BOTTOM - top - 64, { center: true, ladder: [36, 34, 32, 30, 28, 26] });
}

/** A plan card shaped like a table. `marked` columns are outlined to show a gap. */
function planTable(d, at, marked = []) {
  const heads = ["Action", "Owner", "Deadline", "Resources"];
  const actions = ["Phone staff", "Interpreters", "Relay routing", "Notices"];
  const firstW = Math.round(at.w * 0.3), restW = Math.floor((at.w - firstW) / 3);
  const headH = 64, rowH = Math.floor((at.h - headH) / 4);
  const gaps = marked.length ? ` The ${list(marked.map(i => heads[i]))} columns are outlined: they are still empty.` : " The other cells are empty.";
  d.described("Plan card", at, `A plan card set out as a table with four columns: Action, Owner, Deadline and Resources. Four actions fill the first column: phone staff, interpreters, relay routing and notices.${gaps}`);
  d.deco("Plan card sheet", at, { fill: "white", outline: "line" });
  d.deco("Plan card heading row", box(at.x, at.y, at.w, headH), { fill: "light" });
  heads.forEach((head, i) => {
    const x = at.x + (i === 0 ? 0 : firstW + (i - 1) * restW), w = i === 0 ? firstW : restW;
    d.text(`Column ${head}`, box(x + 14, at.y + 15, w - 20, 36), strong(head), { size: 24, skip: true });
    if (i > 0) rule(d, x, at.y, 4, "line", at.h);
  });
  actions.forEach((action, i) => {
    const y = at.y + headH + i * rowH;
    rule(d, at.x, y, at.w, "line", 4);
    d.text(`Action ${i + 1}`, box(at.x + 14, y + Math.round((rowH - 34) / 2), firstW - 20, 36), action, { size: 24, skip: true });
  });
  for (const i of marked) d.deco(`${heads[i]} gap`, box(at.x + firstW + (i - 1) * restW + 2, at.y + 2, restW - 2, at.h - 4), { outline: "navy" });
}

/** Bars of different heights with labels beneath, as one described drawing. */
function bars(d, at, heights, labels, description, tones) {
  d.described("Bars", at, description);
  const n = heights.length, gap = 20, w = Math.floor((at.w - gap * (n - 1)) / n);
  const labelH = 72, most = at.h - labelH - 8;
  rule(d, at.x, at.y + most + 2, at.w, "line", 4);
  heights.forEach((share, i) => {
    const h = Math.round(most * share);
    if (h > 0) bar(d, `Bar ${i + 1}`, box(at.x + i * (w + gap), at.y + most - h, w, h), tones[i] === "solid" ? "navy" : "light");
    if (labels) d.text(`Bar ${i + 1} label`, box(at.x + i * (w + gap) - 8, at.y + most + 12, w + 16, labelH - 8), labels[i], { size: 24, align: "center", skip: true });
  });
}

export const DESIGNED = {
  // Lesson 1
  "L1-S04": (d, s) => withAside(d, s, at => {
    plate(d, "Panel", at, "light");
    page(d, box(at.x + 60, at.y + 40, at.w - 120, at.h - 80), "A blank form, faded.", 6);
  }),
  "L1-S06": (d, s) => shared(d, s, [[0, 1], [2, 3]]),
  "L1-S08": (d, s) => trackPts(d, s, 6, { now: [0, 1, 2, 3, 4, 5], kind: "Six numbered circles joined by a line" }),
  "L1-S09": (d, s) => { const y = trackPts(d, s, 6, { now: [0, 1], below: true }); cardRow(d, s.on_screen, X, y + 8, W, Math.min(240, BOTTOM - y - 8), { bold: true, ladder: [34, 32, 30, 28] }); },
  "L1-S10": (d, s) => { const y = trackPts(d, s, 6, { now: [2, 3], done: [0, 1], below: true }); cardRow(d, s.on_screen, X, y + 8, W, Math.min(240, BOTTOM - y - 8), { bold: true, ladder: [34, 32, 30, 28] }); },
  "L1-S11": (d, s) => {
    const y = trackPts(d, s, 6, { now: [4, 5], done: [0, 1, 2, 3], below: true });
    cardRow(d, s.on_screen.slice(0, 2), X, y + 8, W, 200, { bold: true, ladder: [34, 32, 30, 28] });
    points(d, [s.on_screen[2]], X, y + 240, W, BOTTOM - y - 240, { ladder: [30, 28, 26] });
  },
  "L1-S12": (d, s) => stripPts(d, s, SECTIONS, { now: [0, 1], kind: "Four section cards", items: s.on_screen.map(lead) }),
  "L1-S13": (d, s) => stripPts(d, s, SECTIONS, { now: [2, 3], done: [0, 1], kind: "Four section cards", items: s.on_screen.map(lead) }),
  "L1-S14": (d, s) => {
    const top = frame(d, s) + 56;
    d.described("Project line", box(X, top, W, 96), "A project line from start to finish. The early, design part of the line is shaded green and marked with the Toolkit: that is where it is used. The end of the line is pale.");
    rule(d, X, top + 40, W, "line", 16);
    rule(d, X, top + 40, 400, "green", 16);
    plate(d, "Toolkit marker", box(X + 120, top, 160, 96), "done", "rounded");
    d.text("Toolkit marker words", box(X + 130, top + 30, 140, 40), strong("Toolkit"), { size: 26, align: "center", skip: true });
    points(d, s.on_screen.map(lead), X, top + 150, W, BOTTOM - top - 150, { center: true, ladder: [34, 32, 30, 28] });
  },

  // Lesson 2
  "L2-S04": (d, s) => {
    const top = frame(d, s) + 56;
    const chips = ["Polished", "The right language", "On time"];
    const boxes = across(3, X, top, W, 112, 24);
    chips.forEach((chip, i) => plateText(d, `Tag ${i + 1}`, boxes[i], strong(chip), { tone: "white", shape: "rounded", ladder: [32, 30, 28], align: "center" }));
    d.text("Turn", box(X, top + 168, W, 64), [{ style: "heading", runs: [{ text: s.on_screen[1] }] }]);
    rule(d, X, top + 250, 96, "green", 6);
    d.text("Closing line", box(X, top + 286, W, 90), s.on_screen[2], { size: 32 });
  },
  "L2-S05": (d, s) => menu(d, s, s.on_screen, ["L2-S06", "L2-S07", "L2-S08", "L2-S09"].map(go)),
  "L2-S06": (d, s) => {
    const top = frame(d, s) + 48;
    plateText(d, "Quote", box(X, top, W, 190), [{ style: "body", runs: [{ text: s.on_screen[0], em: true }] }], { tone: "light", ladder: [44, 40, 36, 32], pad: 48 });
    bar(d, "Quote edge", box(X, top, 12, 190), "navy");
    points(d, s.on_screen.slice(1), X, top + 230, W, BOTTOM - top - 230, { center: true, ladder: [38, 36, 34, 32, 30, 28] });
  },
  "L2-S07": (d, s) => withAside(d, s, at => bars(d, at, [0.78, 0.5, 0.62, 0.42], ["Statewide average", "County", "Language group", "Disability group"],
    "One solid bar labelled Statewide average, beside three faint outlined bars labelled County, Language group and Disability group. No values are shown: the bars show what the average leaves out.", ["solid", "faint", "faint", "faint"]), { side: "right", asideW: 560 }),
  "L2-S08": (d, s) => {
    const top = frame(d, s) + 48;
    d.described("Now and next year", box(X, top, W, 120), "Two labels set apart: Burden visible now, and, at a distance, next year.");
    plate(d, "Now", box(X, top, 420, 120), "now", "rounded");
    d.text("Now words", box(X + 20, top + 40, 380, 44), strong("Burden visible now"), { size: 30, align: "center", skip: true });
    rule(d, X + 444, top + 57, 388, "line", 6);
    plate(d, "Next year", box(RIGHT - 264, top, 264, 120), "later", "rounded");
    d.text("Next year words", box(RIGHT - 254, top + 40, 244, 44), "next year", { size: 30, align: "center", skip: true });
    points(d, s.on_screen, X, top + 168, W, BOTTOM - top - 168, { center: true, ladder: [34, 32, 30, 28] });
  },
  "L2-S09": (d, s) => {
    const top = frame(d, s) + 40;
    const h = 260, y = top + Math.round((BOTTOM - top - h) / 2);
    const boxes = across(3, X, y, W, h, 72);
    const size = Math.min(...s.on_screen.map(text => fitSize(paragraphs(strong(text)), boxes[0].w - 48, h - 54, [34, 32, 30, 28])));
    s.on_screen.forEach((text, i) => {
      plateText(d, `Step ${i + 1}`, boxes[i], strong(text), { tone: "white", topBar: "navy", ladder: [size], align: "center" });
      if (i < 2) d.deco(`Arrow ${i + 1}`, box(boxes[i].x + boxes[i].w + 4, y + h / 2 - 24, 64, 48), { shape: "arrow", fill: "green" });
    });
  },
  "L2-S11": (d, s) => grid(d, s, { italic: true, tone: "white" }),
  "L2-S12": (d, s) => pairs(d, s),
  "L2-S13": (d, s) => pairs(d, s),
  "L2-S15": (d, s) => tiles(d, s, { items: s.on_screen.map(lead), align: undefined, bold: false, h: 360 }),

  // Lesson 3
  "L3-S04": (d, s) => withAside(d, s, at => {
    const cx = at.x + at.w / 2, cy = at.y + at.h / 2 - 36;
    d.described("Table", at, "A meeting table seen from above, with six seats. Four seats are filled in: present. Two seats are empty outlines: missing.");
    plate(d, "Table top", box(cx - 150, cy - 64, 300, 128), "pale", "rounded");
    const seats = [[-110, -144], [0, -144], [110, -144], [-110, 80], [0, 80], [110, 80]];
    seats.forEach(([dx, dy], i) => d.deco(`Seat ${i + 1}`, box(cx + dx - 32, cy + dy, 64, 64), i === 2 || i === 4 ? { shape: "circle", fill: "white", outline: "navy" } : { shape: "circle", fill: "navy" }));
    const ly = at.y + at.h - 44;
    bar(d, "Present key", box(at.x + 36, ly + 6, 24, 24), "navy");
    d.text("Present", box(at.x + 72, ly, 120, 36), "Present", { size: 24, skip: true });
    frameBox(d, "Missing key", box(at.x + 216, ly + 6, 24, 24), "navy");
    d.text("Missing", box(at.x + 252, ly, 120, 36), "Missing", { size: 24, skip: true });
  }),
  "L3-S05": (d, s) => menu(d, s, s.on_screen, ["L3-S06", "L3-S07", "L3-S08", "L3-S09"].map(go), { cols: 2 }),
  "L3-S06": (d, s) => withAside(d, s, at => {
    const chips = ["Process owner", "County staff", "People who answer the phone"];
    d.described("Roles", at, "Three role labels: Process owner, County staff, and People who answer the phone.");
    const h = 96, gap = 24, y = at.y + Math.round((at.h - (h * 3 + gap * 2)) / 2);
    chips.forEach((chip, i) => plateText(d, `Role ${i + 1}`, box(at.x, y + i * (h + gap), at.w, h), chip, { tone: "white", shape: "rounded", ladder: [28, 26, 24], align: "center", skip: true }));
  }, { side: "right", asideW: 400, tagText: "1 of 4" }),
  "L3-S07": (d, s) => withAside(d, s, at => {
    const size = 240, y = at.y + Math.round((at.h - size) / 2) - 20;
    d.described("Two circles", at, "Two overlapping circles, labelled People affected and Our team. The overlap is where the team shares the experience of the people affected.");
    d.deco("People affected circle", box(at.x + 10, y, size, size), { shape: "circle", outline: "navy" });
    d.deco("Our team circle", box(at.x + at.w - size - 10, y, size, size), { shape: "circle", outline: "green" });
    d.text("People affected", box(at.x, y + size + 12, 200, 70), "People affected", { size: 24, align: "center", skip: true });
    d.text("Our team", box(at.x + at.w - 200, y + size + 12, 200, 40), "Our team", { size: 24, align: "center", skip: true });
  }, { side: "right", asideW: 400, tagText: "2 of 4" }),
  "L3-S08": (d, s) => shared(d, s, [[0], [1]], { heads: ["We have", "We’re missing"], below: [s.on_screen[2]], tagText: "3 of 4" }),
  "L3-S09": (d, s) => shared(d, s, [[0], [1]], { heads: ["Done", "Planned"], below: [s.on_screen[2]], tagText: "4 of 4", topBars: ["green", "navy"] }),
  "L3-S12": (d, s) => {
    const top = frame(d, s) + 36;
    const h = 300, leftW = 400, rightW = 520;
    const first = paragraphs([strong("At first"), "Administrative staff"]);
    const after = paragraphs([strong("After feedback from the equity professional"), "Administrative staff", "County services supervisor", "Community engagement specialist"]);
    plateText(d, "At first", box(X, top, leftW, h), first, { tone: "pale", topBar: "navy", ladder: [28, 26], top: true, pad: 28 });
    d.deco("Arrow", box(X + leftW + 44, top + h / 2 - 28, 112, 56), { shape: "arrow", fill: "green" });
    plateText(d, "After", box(RIGHT - rightW, top, rightW, h), after, { tone: "pale", topBar: "green", ladder: [28, 26], top: true, pad: 28 });
    plateText(d, "Still missing", box(X, top + h + 28, W, BOTTOM - top - h - 28), "**Still missing:** callers who need an interpreter", { tone: "later", shape: "rounded", ladder: [30, 28, 26], pad: 28 });
  },
  "L3-S14": (d, s) => tiles(d, s, { tone: "white" }),

  // Lesson 4
  "L4-S02": (d, s) => pts(d, s, { tagText: "Lesson 4 · Step 1" }),
  "L4-S04": (d, s) => {
    const top = frame(d, s) + 36;
    d.card("Describe", box(X, top, W, 92), strong(s.on_screen[0]), { fill: "navy" });
    columns(d, [{ lines: [lead(s.on_screen[1])] }, { lines: [lead(s.on_screen[2])] }], X, top + 124, W, BOTTOM - top - 124, { topBars: ["green", "navy"], ladder: [32, 30, 28, 26] });
  },
  "L4-S05": (d, s) => openRows(d, s, "1 to 3 of 5"),
  "L4-S06": (d, s) => openRows(d, s, "4 and 5 of 5"),
  "L4-S07": (d, s) => shared(d, s, [[0], [1]], { topBars: ["green", "navy"] }),
  "L4-S08": (d, s) => openRows(d, s, "1 and 2 of 4"),
  "L4-S09": (d, s) => openRows(d, s, "3 and 4 of 4", { rows: s.on_screen.slice(0, 2), after: [s.on_screen[2]] }),
  "L4-S11": (d, s) => shared(d, s, [[0], [1]], { topBars: ["navy", "green"], below: [lead(s.on_screen[2])] }),
  "L4-S14": (d, s) => tiles(d, s),

  // Lesson 5
  "L5-S04": (d, s) => rows(d, s),
  "L5-S05": (d, s) => grid(d, s, { from: 1 }),
  "L5-S06": (d, s) => pts(d, s, { tagText: "Requirement 1 of 4" }),
  "L5-S07": (d, s) => pts(d, s, { tagText: "Requirement 2 of 4" }),
  "L5-S08": (d, s) => pts(d, s, { tagText: "Requirement 3 of 4" }),
  "L5-S09": (d, s) => pts(d, s, { tagText: "Requirement 4 of 4" }),
  "L5-S11": (d, s) => tiles(d, s, { lines: [s.on_screen[0]], items: s.on_screen.slice(1) }),
  "L5-S12": (d, s) => pts(d, s, { tagText: "Small numbers 1 of 3" }),
  "L5-S13": (d, s) => pts(d, s, { tagText: "Small numbers 2 of 3" }),
  "L5-S14": (d, s) => pts(d, s, { tagText: "Small numbers 3 of 3" }),
  "L5-S15": (d, s) => tiles(d, s, { h: 220 }),
  "L5-S16": (d, s) => stripPts(d, s, EVIDENCE, { now: [0], kind: "Three kinds of evidence" }),
  "L5-S17": (d, s) => stripPts(d, s, EVIDENCE, { now: [1], kind: "Three kinds of evidence" }),
  "L5-S18": (d, s) => stripPts(d, s, EVIDENCE, { now: [2], kind: "Three kinds of evidence" }),
  "L5-S20": (d, s) => {
    const top = frame(d, s) + 32;
    const leftW = 420, h = 232;
    plate(d, "Figure card", box(X, top, leftW, h), "light");
    d.text("Figure", box(X + 32, top + 14, leftW - 64, 118), "**90%**", { size: 88 });
    d.text("Figure words", box(X + 32, top + 138, leftW - 64, 80), s.on_screen[0].replace(/^90% /, ""), { size: 28 });
    plateText(d, "Counties", box(X + leftW + 32, top, W - leftW - 32, h), lead(s.on_screen[1]), { tone: "pale", topBar: "navy", ladder: [34, 32, 30, 28], pad: 36 });
    const by = top + h + 28, labelW = 360;
    d.text("Call lengths line", box(X, by, W, 44), strong(s.on_screen[2]), { size: 30 });
    const bars = box(X, by + 60, W, BOTTOM - by - 60);
    d.described("Call lengths", bars, "Two bars compare call lengths. The bar for a call with an interpreter is twice as long as the bar for a standard call.");
    const rowH = Math.floor((bars.h - 16) / 2);
    [["Standard call", 0.5], ["Call with an interpreter", 1]].forEach(([label, share], i) => {
      const y = bars.y + i * (rowH + 16);
      d.text(`Bar ${i + 1} label`, box(X, y + Math.round((rowH - 36) / 2), labelW, 36), label, { size: 26, skip: true });
      bar(d, `Bar ${i + 1}`, box(X + labelW, y + Math.round((rowH - 40) / 2), Math.round((W - labelW) * share), 40), i ? "navy" : "blue");
    });
  },
  "L5-S21": (d, s) => rows(d, s),
  "L5-S24": (d, s) => {
    let y = frame(d, s) + 28;
    y = strip(d, FIVE, X, y, W, states([0]), told("Five parts", FIVE, [0])) + 28;
    const asideW = 430;
    points(d, s.on_screen, X, y, W - asideW - 56, BOTTOM - y, { center: true, ladder: [32, 30, 28, 26] });
    bars(d, box(RIGHT - asideW, y, asideW, BOTTOM - y), [0.62, 0, 0.86, 0.38, 0.7, 0.5], null, "One bar for the overall average, then four bars of different heights: the same figure broken out by group.", ["solid", "faint", "faint", "faint", "faint", "faint"]);
  },
  "L5-S25": (d, s) => { let y = frame(d, s) + 28; y = strip(d, FIVE, X, y, W, states([1, 2], [0]), told("Five parts", FIVE, [1, 2], [0])) + 28; shared(d, s, [[0], [1, 2]], { heads: ["The story", "Success"], top: y }); },
  "L5-S26": (d, s) => { let y = frame(d, s) + 28; y = strip(d, FIVE, X, y, W, states([3, 4], [0, 1, 2]), told("Five parts", FIVE, [3, 4], [0, 1, 2])) + 28; shared(d, s, [[0, 1], [2]], { heads: ["Privacy", "The barrier"], top: y }); },

  // Lesson 6
  "L6-S04": (d, s) => tiles(d, s, { items: s.on_screen.slice(0, 3), below: [s.on_screen[3]], h: 220 }),
  "L6-S05": (d, s) => menu(d, s, s.on_screen, ["L6-S06", "L6-S07", "L6-S08"].map(go)),
  "L6-S06": (d, s) => stripPts(d, s, PREPARE, { now: [0], kind: "Three points", numbered: true }),
  "L6-S07": (d, s) => stripPts(d, s, PREPARE, { now: [1], done: [0], kind: "Three points", numbered: true }),
  "L6-S08": (d, s) => stripPts(d, s, PREPARE, { now: [2], done: [0, 1], kind: "Three points", numbered: true }),
  "L6-S09": (d, s) => tiles(d, s, { lines: [s.on_screen[0]], items: s.on_screen.slice(1), h: 200 }),
  "L6-S10": (d, s) => stripPts(d, s, FORMAL, { now: [0], kind: "Three tabs" }),
  "L6-S11": (d, s) => stripPts(d, s, FORMAL, { now: [1], kind: "Three tabs" }),
  "L6-S12": (d, s) => stripPts(d, s, FORMAL, { now: [2], kind: "Three tabs" }),
  "L6-S14": (d, s) => tiles(d, s, { items: s.on_screen.map(lead), align: undefined, bold: false, h: 340 }),
  "L6-S16": (d, s) => tiles(d, s, { h: 280 }),
  "L6-S17": (d, s) => stripPts(d, s, ENGAGE_TIPS, { now: [0], kind: "Three tips" }),
  "L6-S18": (d, s) => stripPts(d, s, ENGAGE_TIPS, { now: [1], done: [0], kind: "Three tips" }),
  "L6-S19": (d, s) => stripPts(d, s, ENGAGE_TIPS, { now: [2], done: [0, 1], kind: "Three tips" }),

  // Lesson 7
  "L7-S04": (d, s) => withAside(d, s, at => {
    d.described("Balance", at, "A simple balance with two pans: Benefits on one side and Burdens on the other.");
    const cy = at.y + Math.round(at.h / 2) - 40;
    rule(d, at.x + 20, cy, at.w - 40, "navy", 8);
    rule(d, at.x + at.w / 2 - 4, cy, 8, "navy", 150);
    rule(d, at.x + at.w / 2 - 70, cy + 150, 140, "navy", 8);
    plate(d, "Benefits pan", box(at.x, cy + 28, 180, 84), "now", "rounded");
    d.text("Benefits", box(at.x + 10, cy + 50, 160, 40), strong("Benefits"), { size: 26, align: "center", skip: true });
    plate(d, "Burdens pan", box(at.x + at.w - 180, cy + 28, 180, 84), "now", "rounded");
    d.text("Burdens", box(at.x + at.w - 170, cy + 50, 160, 40), strong("Burdens"), { size: 26, align: "center", skip: true });
  }),
  "L7-S05": (d, s) => {
    const top = frame(d, s) + Math.round((BOTTOM - 136 - 290) * 0.4);
    d.text("Line", box(X, top, W, 64), [{ style: "heading", runs: [{ text: s.on_screen[0] }] }]);
    rule(d, X, top + 80, 96, "green", 6);
    track(d, 5, X + 120, top + 180, W - 240, states([0, 1, 2, 3, 4]), "A row of five numbered circles, 1 to 5: the five questions on the slides that follow.", { size: 110 });
  },
  "L7-S06": (d, s) => fiveQuestions(d, s, 0),
  "L7-S07": (d, s) => fiveQuestions(d, s, 1),
  "L7-S08": (d, s) => fiveQuestions(d, s, 2),
  "L7-S09": (d, s) => fiveQuestions(d, s, 3),
  "L7-S10": (d, s) => fiveQuestions(d, s, 4),
  "L7-S12": (d, s) => grid(d, s, { from: 1 }),
  "L7-S13": (d, s) => sideGrid(d, s, 0),
  "L7-S14": (d, s) => sideGrid(d, s, 1),
  "L7-S15": (d, s) => sideGrid(d, s, 2),
  "L7-S16": (d, s) => sideGrid(d, s, 3),
  "L7-S18": (d, s) => tiles(d, s, { lines: [s.on_screen[0]], items: s.on_screen.slice(1).map(lead), align: undefined, bold: false, h: 300 }),
  "L7-S21": (d, s) => rows(d, s),
  "L7-S22": (d, s) => stripPts(d, s, STEP4_TIPS, { now: [0], kind: "Three tips" }),
  "L7-S23": (d, s) => stripPts(d, s, STEP4_TIPS, { now: [1], done: [0], kind: "Three tips" }),
  "L7-S24": (d, s) => stripPts(d, s, STEP4_TIPS, { now: [2], done: [0, 1], kind: "Three tips" }),

  // Lesson 8
  "L8-S04": (d, s) => sheet(d, s, "light"),
  "L8-S05": (d, s) => tiles(d, s, { from: 1, align: undefined }),
  "L8-S06": (d, s) => tiles(d, s, { from: 4, align: undefined }),
  "L8-S08": (d, s) => sheet(d, s, "white"),
  "L8-S09": (d, s) => withAside(d, s, at => page(d, box(at.x + 40, at.y + 30, at.w - 80, at.h - 60), "A small copy of the example summary card from the slide before.", 6), { side: "right", asideW: 360 }),
  "L8-S14": (d, s) => rows(d, s, { numbers: true }),
  "L8-S15": (d, s) => callout(d, s),
  "L8-S16": (d, s) => callout(d, s),

  // Lesson 9
  "L9-S04": (d, s) => rows(d, s, { apart: true }),
  "L9-S05": (d, s) => stripPts(d, s, PLAN, { now: [0, 1], kind: "Four parts of a plan", items: s.on_screen.map(lead) }),
  "L9-S06": (d, s) => stripPts(d, s, PLAN, { now: [2, 3], done: [0, 1], kind: "Four parts of a plan", items: s.on_screen.map(lead) }),
  "L9-S08": (d, s) => trackPts(d, s, 7, { kind: "A path of seven markers: six steps and a final review", last: " " }),
  "L9-S09": (d, s) => trackPts(d, s, 7, { now: [0, 1, 2], kind: "A path of seven markers: six steps and a final review", last: " " }),
  "L9-S10": (d, s) => trackPts(d, s, 7, { now: [3, 4, 5], done: [0, 1, 2], kind: "A path of seven markers: six steps and a final review", last: " " }),
  "L9-S11": (d, s) => trackPts(d, s, 7, { now: [6], done: [0, 1, 2, 3, 4, 5], kind: "A path of seven markers: six steps and a final review", last: " " }),
  "L9-S13": (d, s) => {
    const top = frame(d, s) + 32;
    const lineH = blockHeight(paragraphs(lead(s.on_screen[0])), 28, W) + 6;
    d.text("Strategy", box(X, top, W, lineH), lead(s.on_screen[0]), { size: 28 });
    const lineH2 = blockHeight(paragraphs(lead(s.on_screen[1])), 28, W) + 6;
    d.text("Actions", box(X, top + lineH + 10, W, lineH2), lead(s.on_screen[1]), { size: 28 });
    const y = top + lineH + lineH2 + 38, tableW = 690;
    planTable(d, box(X, y, tableW, BOTTOM - y));
    plate(d, "Question card", box(X + tableW + 40, y, W - tableW - 40, BOTTOM - y), "light", "rounded");
    const qw = W - tableW - 40 - 56;
    d.text("Who asks", box(X + tableW + 68, y + 28, qw, 76), strong("County services supervisor"), { size: 26 });
    d.text("Question", box(X + tableW + 68, y + 116, qw, BOTTOM - y - 140), [{ style: "body", runs: [{ text: s.on_screen[2], em: true }] }], { size: fitSize(paragraphs(s.on_screen[2]), qw, BOTTOM - y - 140, [34, 32, 30, 28, 26]) });
  },
  "L9-S15": (d, s) => {
    const top = frame(d, s) + 40;
    const tableW = 660;
    planTable(d, box(X, top, tableW, BOTTOM - top), [1, 2]);
    points(d, s.on_screen.map(lead), X + tableW + 56, top, W - tableW - 56, BOTTOM - top, { center: true, ladder: [30, 28, 26, 24] });
  },
  "L9-S17": (d, s) => rows(d, s),

  // Lesson 10
  "L10-S04": (d, s) => withAside(d, s, at => {
    d.described("Conversation", at, "Two speech bubbles facing each other: a conversation.");
    const w = 250, h = 130, y = at.y + Math.round((at.h - (h * 2 + 20)) / 2);
    const bubbles = [[at.x, y, "now", "navy"], [at.x + at.w - w, y + h - 20, "done", "green"]];
    bubbles.forEach(([bx, by, tone, ink], i) => {
      plate(d, `Bubble ${i + 1}`, box(bx, by, w, h), tone, "rounded");
      [150, 190, 110].forEach((len, n) => bar(d, `Bubble ${i + 1} line ${n + 1}`, box(bx + 30, by + 34 + n * 28, len, 8), ink));
    });
  }, { asideW: 380 }),
  "L10-S05": (d, s) => stripPts(d, s, ALIGN, { now: [0], kind: "Three parts of the conversation", head: s.on_screen[0], items: s.on_screen.slice(1) }),
  "L10-S06": (d, s) => stripPts(d, s, ALIGN, { now: [1], done: [0], kind: "Three parts of the conversation" }),
  "L10-S07": (d, s) => stripPts(d, s, ALIGN, { now: [2], done: [0, 1], kind: "Three parts of the conversation" }),
  "L10-S09": (d, s) => trackPts(d, s, 6, { labels: PROCESS, kind: "Five numbered steps and a closing circle, joined by a line", last: " " }),
  "L10-S10": (d, s) => processPair(d, s, [0, 1], []),
  "L10-S11": (d, s) => processPair(d, s, [2, 3], [0, 1]),
  "L10-S12": (d, s) => processPair(d, s, [4, 5], [0, 1, 2, 3]),
  "L10-S14": (d, s) => {
    let y = frame(d, s) + 36;
    y = tag(d, "Three weeks before approval", X, y) + 8;
    const h = blockHeight(paragraphs(s.on_screen[0]), 30, W) + 6;
    d.text("Setting", box(X, y, W, h), s.on_screen[0], { size: 30 });
    y += h + 28;
    columns(d, [{ lines: [lead(s.on_screen[1])] }, { lines: [lead(s.on_screen[2])] }], X, y, W, Math.min(300, BOTTOM - y), { topBars: ["green", "navy"], ladder: [30, 28, 26] });
  },
  "L10-S17": (d, s) => stripPts(d, s, ALIGN_TIPS, { now: [0], kind: "Three tips" }),
  "L10-S18": (d, s) => stripPts(d, s, ALIGN_TIPS, { now: [1], done: [0], kind: "Three tips" }),
  "L10-S19": (d, s) => stripPts(d, s, ALIGN_TIPS, { now: [2], done: [0, 1], kind: "Three tips" }),

  // Lesson 11
  "L11-S04": (d, s) => {
    const top = frame(d, s) + 36;
    const chips = s.on_screen[0].split(" ");
    const boxes = across(4, X, top, W, 96, 20);
    chips.forEach((chip, i) => plateText(d, `Question ${i + 1}`, boxes[i], strong(chip), { tone: "white", shape: "rounded", ladder: [30, 28], align: "center" }));
    plateText(d, "Data question", box(X, top + 116, W, 96), strong(s.on_screen[1]), { tone: "white", shape: "rounded", ladder: [30, 28], align: "center" });
    plateText(d, "Pause", box(X, top + 244, W, 104), strong(s.on_screen[2]), { tone: "light", ladder: [32, 30, 28], pad: 36 });
    bar(d, "Pause edge", box(X, top + 244, 10, 104), "navy");
    points(d, [s.on_screen[3]], X, top + 380, W, BOTTOM - top - 380, { ladder: [30, 28, 26], center: true });
  },
  "L11-S05": (d, s) => menu(d, s, AREAS.map((label, i) => `${i + 1}. ${label}`), ["L11-S06", "L11-S07", "L11-S08", "L11-S09", "L11-S10"].map(go), { side: true, lines: s.on_screen }),
  "L11-S06": (d, s) => sideTiles(d, s, AREAS, 0),
  "L11-S07": (d, s) => sideTiles(d, s, AREAS, 1),
  "L11-S08": (d, s) => sideTiles(d, s, AREAS, 2),
  "L11-S09": (d, s) => sideTiles(d, s, AREAS, 3),
  "L11-S10": (d, s) => sideTiles(d, s, AREAS, 4),
  "L11-S12": (d, s) => {
    let y = frame(d, s) + 56;
    d.text("Line", box(X, y, W, 64), [{ style: "heading", runs: [{ text: s.on_screen[0] }] }]);
    y += 120;
    strip(d, LASTING, X, y, W, states([0, 1, 2, 3, 4]), "A strip of five steps: " + LASTING.join(", ") + ".", { numbered: true });
  },
  "L11-S13": (d, s) => stripPts(d, s, LASTING, { now: [0], kind: "Five steps", numbered: true }),
  "L11-S14": (d, s) => stripPts(d, s, LASTING, { now: [1], done: [0], kind: "Five steps", numbered: true }),
  "L11-S15": (d, s) => stripPts(d, s, LASTING, { now: [2], done: [0, 1], kind: "Five steps", numbered: true }),
  "L11-S16": (d, s) => stripPts(d, s, LASTING, { now: [3], done: [0, 1, 2], kind: "Five steps", numbered: true }),
  "L11-S17": (d, s) => stripPts(d, s, LASTING, { now: [4], done: [0, 1, 2, 3], kind: "Five steps", numbered: true }),
  "L11-S18": (d, s) => stripPts(d, s, LASTING, { done: [0, 1, 2, 3, 4], kind: "Five steps, all done", numbered: true }),
  "L11-S22": (d, s) => rows(d, s),

  // Lesson 12
  "L12-S04": (d, s) => {
    const top = frame(d, s) + 40;
    const quoteW = 440;
    points(d, s.on_screen.slice(0, 3), X, top, W - quoteW - 56, BOTTOM - top, { center: true, ladder: [32, 30, 28, 26] });
    plate(d, "Quote panel", box(RIGHT - quoteW, top, quoteW, BOTTOM - top), "light");
    const list = [{ style: "quote", runs: [{ text: s.on_screen[3] }] }];
    const h = blockHeight(list, 32, quoteW - 72) + 8;
    d.text("Quote", box(RIGHT - quoteW + 36, top + Math.round((BOTTOM - top - h) / 2), quoteW - 72, h), list);
  },
  "L12-S05": (d, s) => tiles(d, s, { from: 1, tagText: "1–2 of 4", align: undefined }),
  "L12-S06": (d, s) => tiles(d, s, { from: 3, tagText: "3–4 of 4", align: undefined }),
  "L12-S07": (d, s) => tiles(d, s, { from: 1, align: undefined }),
  "L12-S08": (d, s) => stripPts(d, s, EVALUATE, { now: [0], kind: "Three evaluation questions", numbered: true, head: s.on_screen[0], items: s.on_screen.slice(1) }),
  "L12-S09": (d, s) => stripPts(d, s, EVALUATE, { now: [1], done: [0], kind: "Three evaluation questions", numbered: true, head: s.on_screen[0], items: s.on_screen.slice(1) }),
  "L12-S10": (d, s) => stripPts(d, s, EVALUATE, { now: [2], done: [0, 1], kind: "Three evaluation questions", numbered: true, head: s.on_screen[0], items: s.on_screen.slice(1) }),
  "L12-S11": (d, s) => rows(d, s),
  "L12-S14": (d, s) => {
    const top = frame(d, s) + 36;
    plateText(d, "Suggested", box(X, top, W, 104), lead(s.on_screen[0]), { tone: "light", ladder: [32, 30, 28], pad: 32 });
    const y = top + 148;
    d.described("Timeline", box(X, y, W, 40), "A timeline with three dated markers: December, January and next fall.");
    rule(d, X, y + 17, W, "line", 6);
    const boxes = across(3, X, y + 64, W, BOTTOM - y - 64, 24);
    boxes.forEach((at, i) => bar(d, `Marker ${i + 1}`, box(at.x + 28, y + 4, 32, 32), "navy"));
    cardRow(d, s.on_screen.slice(1).map(lead), X, y + 64, W, BOTTOM - y - 64, { ladder: [30, 28, 26, 24], top: true });
  },
  "L12-S17": (d, s) => rows(d, s, { numbers: true }),

  // Lesson 13
  "L13-S04": (d, s) => withAside(d, s, at => {
    page(d, box(at.x + 50, at.y + 20, at.w - 100, at.h - 96), "A single page labelled Your conclusion.", 5);
    d.text("Page label", box(at.x, at.y + at.h - 60, at.w, 40), strong("Your conclusion"), { size: 26, align: "center", skip: true });
  }, { asideW: 360 }),
  "L13-S05": (d, s) => rows(d, s),
  "L13-S07": (d, s) => trackPts(d, s, 6, { now: [0, 1, 2], kind: "A path of six numbered stops" }),
  "L13-S08": (d, s) => {
    const top = frame(d, s) + 36;
    points(d, s.on_screen.slice(0, 3), X, top, W, 250, { center: true, ladder: [32, 30, 28, 26] });
    track(d, 6, X + 24, top + 286, W - 48, states([3, 4, 5], [0, 1, 2]), told("A path of six numbered stops", SIX, [3, 4, 5], [0, 1, 2]));
    plateText(d, "Closing line", box(X, top + 396, W, BOTTOM - top - 396), strong(s.on_screen[3]), { tone: "light", ladder: [32, 30, 28], align: "center" });
  },
  "L13-S09": (d, s) => repair(d, s, 0),
  "L13-S10": (d, s, before) => repair(d, s, 3, before),
  "L13-S12": (d, s) => {
    const top = frame(d, s) + 40;
    const labels = ["Decision", "Open risk", "Next review"];
    rowCards(d, s.on_screen.map((text, i) => [{ style: "body", runs: [{ text: labels[i], strong: true }] }, ...paragraphs(text)]), X, top, W, BOTTOM - top, { ladder: [30, 28, 26], most: 150 });
  },
  "L13-S15": (d, s) => tiles(d, s),

  // Lesson 14
  "L14-S02": (d, s) => withAside(d, s, at => toolkitPath(d, at, false), { side: "right", asideW: 400 }),
  "L14-S04": (d, s) => {
    const top = frame(d, s) + 40;
    points(d, s.on_screen, X, top, W, BOTTOM - top - 140, { center: true, ladder: [34, 32, 30, 28] });
    track(d, 6, X + 160, BOTTOM - 84, W - 320, states([0, 1, 2, 3, 4, 5]), "Six numbered circles in a row: the six questions that follow.");
  },
};

const PREPARE = ["Read the community brief", "Prepare for the conversation", "Make it accessible"];
const ENGAGE_TIPS = ["Involve the most affected people, where they are", "Read the community brief and prepare before you go", "Formal paths stay formal"];
const STEP4_TIPS = ["Name both benefits and burdens, and for whom", "Change the proposal; monitoring is not a change", "Check the change against Step 1 and the root cause"];
const EVALUATE = ["How much did we do?", "How well did we do it?", "Is anyone better off?"];

/** Rows of two: a common line in italics, and the short answer beside it. */
function pairs(d, s) {
  const top = frame(d, s) + 40;
  const rowsOf = [[0, 1], [2, 3]];
  const gap = 28, h = Math.floor((BOTTOM - top - gap) / 2), leftW = 540;
  rowsOf.forEach(([q, a], i) => {
    const y = top + i * (h + gap);
    plateText(d, `Line ${i + 1}`, box(X, y, leftW, h), [{ style: "body", runs: [{ text: s.on_screen[q], em: true }] }], { tone: "light", ladder: [32, 30, 28, 26], pad: 32 });
    d.deco(`Arrow ${i + 1}`, box(X + leftW + 8, y + h / 2 - 24, 64, 48), { shape: "arrow", fill: "green" });
    plateText(d, `Answer ${i + 1}`, box(X + leftW + 80, y, W - leftW - 80, h), strong(s.on_screen[a]), { tone: "white", ladder: [32, 30, 28, 26], pad: 32 });
  });
}

/** The five numbered questions across the top with one in view, then the points. */
function fiveQuestions(d, s, now) {
  const top = frame(d, s) + 32;
  const done = Array.from({ length: now }, (_, i) => i);
  const end = track(d, 5, X + 200, top, W - 400, states([now], done), `Five numbered questions, 1 to 5. Question ${now + 1} is in view.`, { size: 64 });
  points(d, s.on_screen, X, end + 32, W, BOTTOM - end - 32, { center: true, ladder: [38, 36, 34, 32, 30, 28] });
}

/** A card shaped like a one-page summary, with the points set on it. */
function sheet(d, s, tone) {
  const top = frame(d, s) + 36;
  const at = box(X + 120, top, W - 240, BOTTOM - top);
  plate(d, "Summary page", at, tone === "light" ? "light" : "white");
  bar(d, "Summary page edge", box(at.x, at.y, at.w, 12), "navy");
  points(d, s.on_screen.map(lead), at.x + 56, at.y + 48, at.w - 112, at.h - 84, { center: true, ladder: [36, 34, 32, 30, 28, 26] });
}

/** A panel with a navy bar down its side. */
function callout(d, s) {
  const top = frame(d, s) + 40;
  plate(d, "Callout", box(X, top, W, BOTTOM - top), "pale");
  bar(d, "Callout bar", box(X, top, 20, BOTTOM - top), "navy");
  points(d, s.on_screen, X + 72, top + 36, W - 128, BOTTOM - top - 72, { center: true, ladder: [38, 36, 34, 32, 30, 28] });
}

/** The process track with two steps in view, each with its line. */
function processPair(d, s, now, done) {
  const top = frame(d, s) + 32;
  const end = track(d, 6, X + 24, top, W - 48, states(now, done), told("Five numbered steps and a closing circle, joined by a line", PROCESS, now, done), { labels: PROCESS, last: " " });
  const y = end + 32;
  columns(d, [{ head: s.on_screen[0], lines: [s.on_screen[1]] }, { head: s.on_screen[2], lines: [s.on_screen[3]] }], X, y, W, BOTTOM - y, { ladder: [30, 28, 26, 24] });
}

/**
 * Six numbered repair steps in two rows of three. The three in view carry their words; steps already covered keep
 * theirs from the slide before; steps still to come show their number only, in a short row.
 */
function repair(d, s, first, before) {
  const top = frame(d, s) + 36;
  const gap = 24, room = BOTTOM - top - gap;
  const all = [0, 1, 2, 3, 4, 5];
  const words = i => (i >= first && i < first + 3 ? s.on_screen[i - first] : i < first && before ? before.on_screen[i] : null);
  const content = all.map(i => (words(i) ? numbered(i + 1, words(i)) : [{ style: "body", runs: [{ text: String(i + 1), strong: true }] }]));
  const tones = all.map(i => (i >= first && i < first + 3 ? "now" : i < first ? "done" : "later"));
  const short = 88;
  const heights = first === 0 ? [room - short, short] : [Math.floor(room / 2), room - Math.floor(room / 2)];
  const size = Math.min(...content.filter((_, i) => words(i)).map(item => fitSize(item, 357 - 48, Math.min(...heights.filter(h => h > short)) - 54, [32, 30, 28, 26, 24])));
  const said = first === 0 ? "Six numbered repair steps. Steps 1 to 3 are in view; steps 4 to 6 come on the next slide." : "Six numbered repair steps. Steps 1 to 3 are already covered; steps 4 to 6 are in view.";
  d.described("Repair steps", box(X, top, W, BOTTOM - top), said);
  cardRow(d, content.slice(0, 3), X, top, W, heights[0], { ladder: [size], tones: tones.slice(0, 3), topBar: null, top: true, skipWhen: i => first !== 0 });
  cardRow(d, content.slice(3), X, top + heights[0] + gap, W, heights[1], { ladder: [size], tones: tones.slice(3), topBar: null, top: first !== 0, skipWhen: i => first === 0 });
}
