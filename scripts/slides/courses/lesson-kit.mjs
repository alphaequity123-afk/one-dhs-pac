/**
 * The pattern every slide course follows (program owner, December 23, 2026): one or two ideas on a slide, in few words;
 * a work situation and a short practice in every part; and a Resources page at the end.
 *
 * What a slide does not show is behind its "Learn more" button, whole and as written, so nothing the page course said is
 * lost and nobody needs a recording to reach it. `SlideCourse.finish` still stops when a word of it is nowhere.
 */
import * as c from "../toolkit/compose.mjs";
import { RIGHT, W, X } from "../toolkit/compose.mjs";
import { box, lineCount, setHeight, STAGE, textWidth } from "../toolkit/kit.mjs";
import { link, sentences, set, SlideCourse } from "./course-kit.mjs";
import { viewOf } from "../toolkit/photos.mjs";

const SIZE = 28, PANEL = box(16, 120, 1248, 584), INSIDE = 1184, NEXT = 68;
export const altFor = (p, w, h) => (p.kept || viewOf(p, w, h).shown >= 0.9 ? undefined : ["A meeting room.", "A person at work.", "Two people at work together.", "Three people at work together."][viewOf(p, w, h).people] ?? "People at work together.");
const wide = (label, size = 28) => Math.max(220, Math.ceil(textWidth(set(label), size, 700)) + 96);
const head = text => ({ style: "body", runs: [{ text: set(text), strong: true }] });
/** A paragraph of a panel. A source is { label, href }: its name, as a link. */
const plain = text => (text.href ? link(set(text.label), text.href) : { style: "body", runs: [{ text: set(text) }] });

/** Texts on as many pages as they need at a size that reads well. A page breaks between paragraphs, or between sentences in a long one. */
function pagesOf(parts) {
  const room = more => PANEL.h - 108 - (more ? NEXT + 32 : 24);
  const pages = [];
  let page = [];
  const fits = (list, more) => setHeight(list, SIZE, INSIDE) <= room(more);
  const flush = () => { if (page.length) pages.push(page); page = []; };
  parts.forEach(({ title, texts }, n) => {
    const lead = title && parts.length > 1 ? [head(title)] : [];
    // A new part starts on the page before it only when a good piece of it fits there.
    texts.forEach((text, i) => {
      const add = i === 0 ? [...lead, plain(text)] : [plain(text)];
      if (fits([...page, ...add], true)) { page.push(...add); return; }
      if (i === 0 && n) flush();
      if (page.length && fits(add, true)) { flush(); page.push(...add); return; }
      if (i === 0) page.push(...lead);
      if (text.href) throw new Error(`A source has too long a name: ${text.label}`);
      let run = "";
      for (const sentence of sentences(text)) {
        const next = run ? `${run} ${sentence}` : sentence;
        if (fits([...page, plain(next)], true)) { run = next; continue; }
        if (run) page.push(plain(run));
        flush();
        run = sentence;
      }
      if (run) page.push(plain(run));
    });
  });
  flush();
  return pages;
}

export class LessonCourse extends SlideCourse {
  /** Panels with `parts` on them, one after the other. Returns the first one's id. */
  layers(d, heading, parts) {
    // A panel's name holds 80 letters: a longer title is called by its words before the colon.
    if (heading.length > 62) heading = heading.split(":")[0].slice(0, 62).trim();
    const pages = pagesOf(parts), made = [];
    let then;
    for (let i = pages.length - 1; i >= 0; i--) {
      const name = pages.length > 1 ? `${heading} (${i + 1} of ${pages.length})` : heading, onward = then;
      const panel = d.panel(set(name), set(name), PANEL, () => {
        const h = PANEL.h - 108 - (onward ? NEXT + 32 : 24), // Under 36 units: larger words take a heading's colour, which on a navy slide is white, and the page they stand on is white too.
          size = pages.length > 1 ? SIZE : [34, 32, 30, SIZE].find(step => setHeight(pages[i], step, INSIDE) <= h);
        d.text("Words", box(PANEL.x + 32, PANEL.y + 96, INSIDE, h), pages[i], { size });
        // Each button says where it goes, so no two on a slide read alike.
        const label = `${heading}, page ${i + 2}`, w = wide(label, 28);
        if (onward) d.button("Next page", box(PANEL.x + PANEL.w - 32 - w, PANEL.y + PANEL.h - NEXT - 24, w, NEXT), set(label), onward, "primary");
      });
      then = [{ do: "show-panel", panel: panel.id }];
      made.unshift(panel);
    }
    // The panels stand in the file in the order they are read.
    d.panels.splice(d.panels.length - made.length, made.length, ...made);
    return made[0].id;
  }
  more(d, at, heading, parts, style = "secondary") {
    if (parts?.length) d.button("Learn more", box(at.x, at.y, 360, 68), "Learn more", [{ do: "show-panel", panel: this.layers(d, heading, parts) }], style);
  }

  /**
   * One idea, or two. `lines`: what the slide shows. `parts`: { title, texts } for "Learn more".
   * `voice`: a recording, or { src, cues } where its own captions are known.
   * `as`: "photo" beside a photograph, "pair" two fields, "big" one line on navy, "over" the ideas one above the other.
   */
  idea(title, { say, lines, parts, as, pictures, voice, extra }) {
    const turn = this.turn++, items = set(lines), way = as ?? (lines.length === 1 ? ["photo", "big"][turn % 2] : ["photo", "pair", "photo", "over"][turn % 4]);
    const foot = 588;
    const strip = d => { if (!parts?.length) return; d.field("Foot", box(0, foot, STAGE.w, STAGE.h - foot), "white"); this.more(d, { x: X, y: foot + 32 }, title, parts, "primary"); };
    const photo = (w, side) => (d, s, p) => {
      const top = c.open(d, s, { design: "words-on-navy" }), h = STAGE.h - top, x = side === "left" ? 0 : STAGE.w - w;
      if (!p) throw new Error("no picture");
      const show = () => c.photo(d, box(side === "left" ? w : 0, top, STAGE.w - w, h), p, { alt: altFor(p, STAGE.w - w, h) });
      if (side === "right") show();
      d.field("Field", box(x, top, w, h), "navy");
      const left = side === "left" ? X : x + 56;
      d.words("Words", { x: left, y: top + 24, w: w - X - 56, h: h - 48 - (parts?.length ? 104 : 0) }, items, { on: "navy", ruled: true, ladder: [52, 48, 44, 40, 38, 36, 34, 32], role: "body" });
      this.more(d, { x: left, y: STAGE.h - 108 }, title, parts, "primary");
      if (side === "left") show();
    };
    const pair = (d, s) => {
      c.thoughts(d, items.map((words, i) => ({ fill: i ? "light" : "navy", words })), c.open(d, s, { design: "two-halves" }), { foot: parts?.length ? foot : STAGE.h, ladder: [52, 48, 44, 40, 38, 36, 34, 32] });
      strip(d);
      // The second half keeps its light blue down to the slide's foot.
      if (parts?.length && items.length === 2) d.field("Second half, foot", box(STAGE.w / 2, foot, STAGE.w / 2, STAGE.h - foot), "light");
    };
    const over = (d, s) => {
      c.stacked(d, items.map((words, i) => ({ fill: ["navy", "blue", "light", "navy"][i], words, bold: true })), c.open(d, s), { foot: parts?.length ? foot : STAGE.h, ladder: [52, 48, 44, 40, 38, 36, 34, 32] });
      strip(d);
    };
    // As the finished Toolkit course sets its key messages: large, bold and from the left, on navy.
    const big = (d, s) => {
      const top = c.open(d, s, { background: "navy" }), [first, ...rest] = items, under = rest.length ? 104 : 0, foot = STAGE.h - (parts?.length ? 148 : 56);
      d.words("Statement", { x: X, y: top + 32, w: W, h: foot - top - 32 - under }, first, { on: "navy", bold: true, ladder: [96, 88, 80, 72, 64, 60, 56, 52, 48, 44], valign: "middle", role: "body" });
      if (rest.length) d.words("Line 2", { x: X, y: foot - under, w: W - 160, h: under }, rest, { on: "navy", ladder: [44, 40, 36, 34, 32], role: "second" });
      this.more(d, { x: X, y: STAGE.h - 108 }, title, parts, "primary");
    };
    const side = turn % 3 === 1 ? "right" : "left", photos = [photo(600, side), photo(700, side)];
    const ways = { photo: [...photos, items.length > 1 ? over : big], pair: [pair, over], over: [over, ...photos], big: [big, ...photos] }[way];
    return this.slide(title, say ?? lines, ways, { pictures: this.photos(pictures), voice, extra });
  }

  /** Up to eight things to open, each with its own words: a person reads the ones they want. `items`: [label, parts]. */
  explore(title, line, items, say = line) {
    this.slide(title, [say].flat(), (d, s) => {
      const top = c.open(d, s, { background: "light" }), long = items.some(([label]) => lineCount([{ text: set(label), strong: true }], 28, 470) > 2), cols = items.length > (long ? 5 : 4) ? 2 : 1, rows = Math.ceil(items.length / cols);
      const first = top + 128, h = Math.min(96, Math.floor((STAGE.h - first - 40 - 20 * (rows - 1)) / rows)), w = cols === 2 ? 548 : W;
      d.words("What to do", { x: X, y: top + 32, w: W, h: 84 }, set(line), { on: "navy", ladder: [36, 34, 32, 30, 28], role: "body" });
      // Drawn down the columns' rows, so the buttons are read in the order they stand.
      items.forEach(([label, parts], i) => d.button(`Open ${set(label)}`, box(X + (i % cols) * (548 + 24), first + Math.floor(i / cols) * (h + 20), w, h), set(label), [{ do: "show-panel", panel: this.layers(d, label, parts) }], "secondary"));
    });
  }

  /** A situation told in its own sentences, on as many slides as its length asks for. What a person says is not parted. */
  told(title, text, { extra, first, room = 34 } = {}) {
    const count = words => words.split(/\s+/).length, open = said => (said.match(/“/g) ?? []).length > (said.match(/”/g) ?? []).length, whole = [], groups = [];
    for (const sentence of sentences(set(text))) if (whole.length && open(whole.at(-1))) whole[whole.length - 1] += ` ${sentence}`; else whole.push(sentence);
    for (const sentence of whole) { const last = groups.at(-1); if (last && count(last.join(" ")) + count(sentence) <= room) last.push(sentence); else groups.push([sentence]); }
    groups.forEach((lines, i) => { const shown = i || !first ? [lines.join(" ")] : [first, lines.join(" ")]; this.idea(groups.length > 1 ? `${title} (${i + 1} of ${groups.length})` : title, { say: shown, lines: shown, as: "photo", extra }); });
  }

  /** A work situation, on its own slide, before its question. */
  situation(title, text, lines = [text]) { return this.idea(title, { say: text, lines, as: "photo" }); }

  /**
   * The Resources page: working links and files. `rows`: { label, note, href } or { label, note, files: [[button, download id]] }.
   * An address that starts with "/" opens in the application, and in a package at the application's public address.
   */
  resources(title, rows, { size = 4 } = {}) {
    const first = this.next();
    for (let i = 0; i < rows.length; i += size) {
      const some = rows.slice(i, i + size), name = rows.length > size ? `${title} (${i / size + 1} of ${Math.ceil(rows.length / size)})` : title;
      this.slide(name, some.map(row => `${row.label}. ${row.note}`), (d, s) => {
        const top = c.open(d, s), h = Math.floor((STAGE.h - top) / Math.max(3, some.length));
        some.forEach((row, k) => {
          const fill = k % 2 ? "white" : "light", y = top + k * h, last = k === some.length - 1 && some.length >= 3;
          if (fill === "light") d.field(`Row ${k + 1}`, box(0, y, STAGE.w, last ? STAGE.h - y : h), fill);
          const buttons = row.files ?? [], room = buttons.reduce((sum, [label]) => sum + wide(label) + 20, 0);
          d.words(`Resource ${k + 1}`, { x: X, y: y + 24, w: W - room, h: h - 48 }, [row.href ? link(set(row.label), row.href) : head(row.label), plain(row.note)], { on: fill, ladder: [34, 32, 30, 28], valign: "middle", role: k === 0 ? "body" : undefined });
          let x = RIGHT - room + 20;
          for (const [label, file] of buttons) { d.button(`${row.label}: ${label}`, box(x, y + Math.round((h - 68) / 2), wide(label), 68), label, [{ do: "download", file }], "primary"); x += wide(label) + 20; }
        });
      });
    }
    return first;
  }
  /** A file learners can take away. */
  file(id, title, src, type, bytes) {
    this.files = [...(this.files ?? []), { id: `${id}doc`, kind: "document", src, type, bytes, title }];
    this.downloads.push({ id, title, media: `${id}doc` });
  }
}
