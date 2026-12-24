/**
 * The slides that look the same all through the Toolkit course: its cover and its last slide, the opening of each
 * lesson, and the practice. What every other slide looks like is in lessons.mjs.
 *
 * Each function takes a Draw (kit.mjs) and a storyboard slide and puts objects on it. The words are the storyboard's.
 */
import { photo as placePhoto, RIGHT, strong, W, X } from "./compose.mjs";
import { across, blockHeight, box, certainWidth, Draw, lead, setHeight, lineCount, paragraphs, runsOf, textWidth } from "./kit.mjs";

/** The room the player's "Optional practice" label takes at the end of a practice slide's title bar. */
const TAG_ROOM = 280;

/**
 * The title of a practice slide in its bar, and the field under it, from edge to edge, where the practice goes. The
 * player says "Optional practice" in the bar, and lays the question or the cards out in the field.
 */
function practiceField(d, s) {
  Object.assign(d, { design: "practice", background: "light" });
  // A title is 48 units at a line height of 1.12: two lines need 108 units and three need 162, with room above and below.
  const lines = lineCount(runsOf(s.title), 48, W - TAG_ROOM, 700, 700, -0.015);
  const h = lines <= 1 ? 112 : lines === 2 ? 152 : 208;
  d.title(box(0, 0, 1280, h));
  return box(0, h, 1280, 720 - h);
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

/**
 * A cover as the finished Toolkit course has it: the title, its lime rule, a line and the way in on navy at the left, and
 * the photograph beside them from top to foot. `photograph` draws it in the place it is given.
 */
export function paperCover(d, title, photograph, line, { w = 640 } = {}) {
  Object.assign(d, { design: "title", background: "navy" });
  const tall = at => lineCount(runsOf(title), 64, at - X - 64, 700, 700, -0.015) * 70 + 44;
  // A long title has a wider half, so it keeps to five lines.
  w = [w, 720, 800].find(at => at >= w && tall(at) <= 394) ?? 800;
  const words = w - X - 64;
  photograph(box(w, 0, 1280 - w, 720));
  // A title of four lines takes the room a shorter one leaves to the words under it.
  const h = Math.max(200, tall(w)), y = Math.max(72, Math.round((560 - h - 150) / 2));
  d.title(box(X, y, words, h));
  // The line is in the slide's own text too, so a title that needs all the room may stand without it.
  if (line && setHeight(paragraphs(line), 24, words) <= 580 - y - h - 28) d.words("Course line", { x: X, y: y + h + 28, w: words, h: 580 - y - h - 28 }, line, { on: "navy", ladder: [30, 28, 26, 24], role: "subtitle" });
  d.button("Start", box(X, 600, 300, 68), "Start the course", [{ do: "go-to", slide: "next" }], "primary");
}

/** The course's cover, and its last slide with the same photograph. */
export function cover(d, s, picture, closing = false) {
  if (Draw.paper && !closing) return paperCover(d, s.title, at => d.picture("Cover picture", at, picture.id, { alt: picture.alt, focus: "50% 40%", role: "picture" }), [s.on_screen[0], s.on_screen[1], strong(s.on_screen[2])], { w: 600 });
  Object.assign(d, { design: "title", background: "navy" });
  // The photograph is held at its top: the line on the whiteboard and every face stay in view, and the trim comes
  // off the table.
  const top = closing ? 400 : 456;
  d.picture("Cover picture", box(0, 0, 1280, top), picture.id, { alt: picture.alt, focus: "50% 0%", role: "picture" });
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

/** The opening of a lesson: its photograph across the slide, and its name on navy under it. */
export function lessonTitle(d, s, lesson, photo, alt) {
  Object.assign(d, { design: "opener", background: "navy" });
  const label = s.on_screen[0], lines = s.on_screen.slice(1);
  const titleLines = lineCount(runsOf(s.title), 48, W, 700, 700, -0.015);
  // The title's lines, then the short rule the player draws under them.
  const titleH = titleLines * 54 + 30;
  // The lines under the title sit side by side: each as wide as its words where they all fit on one line, and in
  // equal columns where they do not.
  const lists = lines.map(text => paragraphs(lead(text)));
  const natural = lists.map(l => Math.ceil(l[0].runs.reduce((sum, run) => sum + textWidth(run.text, 26, run.strong ? 700 : 400), 0)) + 28);
  const natW = natural.reduce((sum, w) => sum + w, 0);
  const gap = [64, 48].find(space => natW + space * (lines.length - 1) <= W);
  const fits = gap !== undefined;
  let at = X;
  const boxes = fits ? natural.map(w => { const made = box(at, 0, w, 10); at += w + gap; return made; }) : across(lines.length, X, 0, W, 10, 48);
  const widths = fits ? natural : lists.map((l, i) => certainWidth(l, 26, boxes[i].w));
  const linesH = lines.length ? Math.max(...lists.map((l, i) => blockHeight(l, 26, widths[i]))) + 4 : 0;
  // A second title line takes its room from the spaces round the words, not from the faces in the photograph.
  const [over, under, foot] = titleLines > 1 ? [22, 8, 26] : [28, 12, 36];
  const footH = over + 40 + under + titleH + (lines.length ? 14 + linesH : 0) + foot;
  // With no photograph that fits the lesson, its name stands alone on navy, in the middle of the slide.
  const top = photo ? 720 - footH : Math.round((720 - footH) / 2);
  // The finished Toolkit course opens a lesson with its header, and the photograph under it.
  if (photo && !Draw.paper) placePhoto(d, box(0, 0, 1280, top), photo, { alt, name: "Lesson picture" });
  let y = (photo && Draw.paper ? 0 : top) + over;
  d.text("Lesson label", box(X, y + 2, Math.min(W, Math.max(320, Math.ceil(textWidth(label, 26, 400)) + 28)), 36), label, { size: 26 });
  if (lesson in STOP_OF) pathOnNavy(d, RIGHT, y, STOP_OF[lesson]);
  y += 40 + under;
  d.title(box(X, y, W, titleH));
  y += titleH + 14;
  lists.forEach((l, i) => d.text(`Lesson line ${i + 1}`, box(boxes[i].x, y, widths[i], linesH), l, { size: 26, role: i === 0 ? "subtitle" : undefined }));
  if (photo && Draw.paper) placePhoto(d, box(0, footH, 1280, top), photo, { alt, name: "Lesson picture" });
}

export function flipCards(d, s) {
  const { items, feedback } = s.practice, field = practiceField(d, s);
  const cards = items.map((front, i) => ({ id: d.newId("c"), front, back: feedback[i] }));
  d.put({ kind: "cards", id: d.newId(), name: "Cards", box: field, role: "question", prompt: s.on_screen[1], cards });
}

export function question(d, s) {
  const { prompt, items, feedback, best_choice: best } = s.practice, field = practiceField(d, s);
  const choices = items.map((text, i) => ({ id: d.newId("q"), text, ...(i + 1 === best ? { fits: true } : {}), feedback: feedback[i] }));
  d.put({ kind: "question", id: d.newId(), name: "Practice question", box: field, role: "question", question: { type: "choose-one", prompt, choices } });
}

export function sorting(d, s) {
  const { items: statements, categories, feedback } = s.practice, field = practiceField(d, s);
  const groups = categories.map(name => ({ id: d.newId("g"), name }));
  const items = statements.map((text, i) => ({ id: d.newId("q"), text, group: groups[categories.indexOf(feedback[i])].id }));
  d.put({ kind: "question", id: d.newId(), name: "Practice sorting", box: field, role: "question", question: { type: "sort", prompt: s.on_screen[1], groups, items } });
}
