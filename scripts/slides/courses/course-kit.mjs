/**
 * Puts a course that was written as pages onto slides, in the look of the Toolkit slide course.
 *
 * The words are the page course's own, read from its files. A slide carries one or more of its sentences, whole and as
 * written; the full wording is the slide's narration script, which the player shows under "Slide text". Nothing here
 * writes, shortens or joins a sentence. `finish` stops when a word of the page course is on no slide.
 *
 * Used by scripts/slides/courses/community-brief.mjs and clas.mjs.
 */
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runChecks } from "../../../lib/slides/checks.ts";
import { captionsFromScript } from "../../../lib/slides/captions.ts";
import { mp3Seconds } from "../../../lib/slides/mp3.ts";
import { automaticOrder } from "../../../lib/slides/reading-order.ts";
import { checkSlideFile } from "../../../lib/slides/schema.ts";
import * as c from "../toolkit/compose.mjs";
import { X, W } from "../toolkit/compose.mjs";
import { box, Draw, typeset } from "../toolkit/kit.mjs";
import * as layouts from "../toolkit/layouts.mjs";
import { OPENERS } from "../toolkit/lessons.mjs";
import { PHOTOS, viewOf } from "../toolkit/photos.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
export const set = v => (typeof v === "string" ? typeset(v) : Array.isArray(v) ? v.map(set) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, e]) => [k, set(e)])) : v);
export const link = (label, href, style = "body") => ({ style, runs: [{ text: label, href, strong: true }] });
export const pic = (...names) => names.map(name => ({ ...PHOTOS[name], name, opens: OPENERS[Number(name)] }));
const ANY = Object.keys(PHOTOS);
const FILLS = ["navy", "blue", "light", "white"];
const wordCount = text => text.split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word)).length;
const tidy = text => text.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim().toLowerCase();

const altFor = (p, w, h) => {
  const view = viewOf(p, w, h);
  if (view.shown >= 0.9) return undefined;
  return ["A meeting room.", "A person at work.", "Two people at work together.", "Three people at work together."][view.people] ?? "People at work together.";
};

/** Where a full stop does not end a sentence. */
const SHORT = /(?:\b(?:Dr|Mr|Mrs|Ms|Rev|St|Jr|Sr|No|vs|Inc|Gen|Gov|Sen|approx|ca|cf|et al|Ph\.D|e\.g|i\.e|a\.m|p\.m)|\b[A-Z]|\b(?:[A-Z]\.)+[A-Z])\.$/;
/** A paragraph's sentences, whole and as written. */
export function sentences(text) {
  const out = [];
  let from = 0;
  for (const match of text.matchAll(/[.?!][”"’')]*\s+(?=[“"‘'(]?[A-Z0-9])/g)) {
    const end = match.index + match[0].trimEnd().length, part = text.slice(from, end);
    if (SHORT.test(part.replace(/[”"’')]+$/, ""))) continue;
    out.push(part.trim());
    from = match.index + match[0].length;
  }
  if (text.slice(from).trim()) out.push(text.slice(from).trim());
  return out;
}

/** Sentences that lean on the one before them read oddly alone on a slide. */
const LEANS = /^(It|They|This|That|These|Those|He|She|His|Her|Its|Their|But|And|So|Then|Here|There|Some|Others|Another|One|Each|Neither|Both|Instead|Also|For example|The (?:first|second|other|same|latter|former))\b/;
/** The sentences of a paragraph that stand on its slide: `most` of them, in the paragraph's order, `room` words together. */
export function picks(text, { most = 1, room = 26 } = {}) {
  const all = sentences(text).map((words, i) => ({ words, i, n: wordCount(words) }));
  const rank = s => (s.n > 22 ? -(s.n - 22) * 3 : 0) + (s.n < 4 ? -6 : 0) + (LEANS.test(s.words) ? -7 : 0) + (s.i === 0 ? 6 : 0) + (/\d/.test(s.words) ? 2 : 0) + (/\?$/.test(s.words) ? 2 : 0) + (s.n >= 6 && s.n <= 16 ? 4 : 0);
  const chosen = [];
  let used = 0;
  for (const s of [...all].sort((a, b) => rank(b) - rank(a) || a.i - b.i)) {
    if (chosen.length === most) break;
    if (chosen.length && used + s.n > room) continue;
    chosen.push(s);
    used += s.n;
  }
  return chosen.sort((a, b) => a.i - b.i).map(s => s.words);
}

export class SlideCourse {
  /** `site`: the words that open the course (title, summary); `file`: where the course file goes. */
  constructor({ id, slug, title, summary, language = "en" }) {
    Object.assign(this, { id, slug, title, summary, language, lessons: [], audio: [], downloads: [], turn: 0, photoTurn: 0 });
  }

  lesson(title) { this.lessons.push({ title: set(title), slides: [] }); return this.lessons.length; }
  get last() { return this.lessons.at(-1); }
  /** The id the next slide will have, for buttons that lead to it. */
  idOf(lesson, slide) { return `l${String(lesson).padStart(2, "0")}s${String(slide).padStart(2, "0")}sl`; }
  next() { return this.idOf(this.lessons.length, this.last.slides.length + 1); }

  /** A slide. `draws` are the ways to draw it, best first: the first whose words fit is used. */
  slide(title, say, draws, { pictures, voice } = {}) {
    this.last.slides.push({ title: set(title), say: set([say].flat()).join("\n\n"), draws: [draws].flat(), pictures, voice });
    return this.idOf(this.lessons.length, this.last.slides.length);
  }

  /** A few photographs to try, never the same run twice in a row. */
  photos(preferred = []) {
    const start = this.photoTurn = (this.photoTurn + 5) % ANY.length;
    return [...pic(...preferred), ...pic(...ANY.slice(start), ...ANY.slice(0, start))];
  }

  cover(say, line, label, pictures, voice) {
    this.slide(this.title, say, (d, s, p) => {
      Object.assign(d, { design: "title", background: "navy" });
      c.photo(d, box(0, 0, 1280, 440), p, { alt: p.opens ?? altFor(p, 1280, 440), name: "Cover picture" });
      d.title(box(X, 476, W, 110));
      d.words("Course line", { x: X, y: 600, w: W, h: 96 }, set(line), { on: "navy", ladder: [32, 30, 28, 26, 24], role: "subtitle" });
      void label;
    }, { pictures: pic(...pictures), voice });
  }
  opener(title, say, label, lines, pictures) {
    this.slide(title, say, (d, s, p) => layouts.lessonTitle(d, { ...s, on_screen: [label, ...set(lines)] }, 1, p, p.opens ?? altFor(p, 1280, 460)), { pictures: this.photos(pictures) });
  }
  /** Words read in one recording: a photograph, a line of them on the slide, and all of them as its text. */
  recorded(title, say, lines, pictures, voice) {
    this.slide(title, say, [[44, 40, 36, 34, 32, 30, 28]].flatMap(ladder => [576, 720].map(w => (d, s, p) => c.besidePhoto(d, s, p, set(lines), { w, ladder, alt: altFor(p, 1280 - w, 608) }))), { pictures: this.photos(pictures), voice });
  }
  statement(title, say, lines) {
    this.slide(title, say, (d, s) => c.statement(d, { ...s, on_screen: set(lines) }, { sizes: [112, 104, 96, 88, 80, 72, 64, 56, 52, 48, 44] }));
  }
  quiz(title, say, prompt, options) {
    const best = options.findIndex(option => option.fits) + 1;
    this.slide(title, [say, prompt, options.map(option => option.text)].flat(2), (d, s) => layouts.question(d, { ...s, practice: set({ prompt, items: options.map(o => o.text), feedback: options.map(o => o.feedback), best_choice: best }) }));
  }
  /** Labelled parts, one above the other. */
  parts(title, say, rows) {
    this.slide(title, say, [
      (d, s) => c.stacked(d, rows.map(([head, words], i) => ({ fill: FILLS[i % 4], head: set(head), words: set(words) })), c.open(d, s), { ladder: [40, 38, 36, 34, 32, 30, 28] }),
      (d, s) => c.stacked(d, rows.map(([head, words], i) => ({ fill: FILLS[i % 4], head: set(head), words: set(words) })), c.open(d, s), { headW: 280, headSizes: [36, 34, 32, 30, 28], gap: 40, ladder: [32, 30, 28, 26, 24] }),
    ]);
  }
  /** Whole points, up to four to a slide, one above the other. */
  points(title, points, before = []) {
    const size = points.length === 5 ? 3 : 4;
    for (let i = 0; i < points.length; i += size) {
      const some = points.slice(i, i + size);
      this.slide(points.length > size ? `${title} (${i / size + 1} of ${Math.ceil(points.length / size)})` : title, i ? some : [before, some].flat(), [
        (d, s) => c.bands(d, set(some), c.open(d, s), { ladder: [44, 40, 38, 36, 34, 32, 30, 28] }),
        (d, s) => c.bands(d, set(some), c.open(d, s), { ladder: [27, 26, 25, 24] }),
      ]);
    }
  }
  /** A page's one-page job aid: when to use it, its lists, and who to ask. */
  jobAid({ title, useWhen, sections, remember, askWho }, expected, name = "Job aid") {
    this.statement(name, [title, useWhen], [useWhen]);
    for (const { heading, items } of sections) this.points(`${name}: ${heading}`, items);
    this.points(`${name}: Remember`, remember);
    this.points(`${name}: Who to ask`, askWho);
    expected.push(useWhen, ...sections.flatMap(({ heading, items }) => [heading, ...items]), ...remember, ...askWho);
  }
  links(title, say, rows) {
    for (let i = 0; i < rows.length; i += 4) {
      const some = rows.slice(i, i + 4);
      this.slide(rows.length > 4 ? `${title}, part ${i / 4 + 1}` : title, i ? some.map(row => row.say) : [say, ...some.map(row => row.say)].flat(), (d, s) =>
        c.stacked(d, some.map((row, k) => ({ fill: k % 2 ? "white" : "light", words: [link(set(row.label), row.href), ...(row.note ? [{ style: "body", runs: [{ text: set(row.note) }] }] : [])] })), c.open(d, s), { ladder: [34, 32, 30, 28, 26, 24] }));
    }
  }
  menu(title, say, buttons, lead) {
    this.slide(title, say, (d, s) => c.menu(d, s, buttons.map(b => set(b[0])), buttons.map(b => b[1]), { cols: buttons.length + (lead ? 1 : 0) > 3 ? 2 : 1, ...(lead ? { lead: set([lead].flat()) } : {}) }));
  }

  /** A run of paragraphs, on as many slides as their length asks for. */
  prose(title, paragraphs, { pictures = [], words = 95, screen = {} } = {}) {
    const groups = [];
    for (const text of paragraphs) {
      const n = wordCount(text), group = groups.at(-1);
      if (group && group.n + n <= words && group.texts.length < 3) { group.texts.push(text); group.n += n; } else groups.push({ texts: [text], n });
    }
    groups.forEach((group, i) => {
      const name = groups.length > 1 ? `${title} (${i + 1} of ${groups.length})` : title;
      const { texts } = group, turn = this.turn++;
      const items = screen[i] ?? (texts.length === 1 ? picks(texts[0], { most: 2, room: 30 }) : texts.flatMap(text => picks(text)));
      const total = items.reduce((n, text) => n + wordCount(text), 0);
      const fill = turn % 3 === 2 ? "light" : "navy", side = turn % 2 ? "right" : "left";
      const beside = (w, ladder) => (d, s, p) => { if (!p) throw new Error("no picture"); c.besidePhoto(d, s, p, set(items), { side, w, fill, ladder, alt: altFor(p, 1280 - w, 608) }); };
      const bands = (d, s) => c.bands(d, set(items), c.open(d, s), { ladder: [56, 52, 48, 44, 40, 36, 34, 32, 30, 28] });
      const fields = (d, s) => c.thoughts(d, set(items).map((text, k) => ({ fill: k ? "light" : "navy", words: text })), c.open(d, s, { design: "two-halves" }), { ladder: [48, 44, 40, 38, 36, 34, 32, 30, 28] });
      const one = (d, s) => c.statement(d, { ...s, on_screen: set(items) }, { sizes: [96, 88, 80, 72, 64, 56, 52, 48, 44, 40] });
      const roomy = beside(576, [44, 40, 38, 36, 34, 32, 30, 28]), wide = beside(720, [36, 34, 32, 30, 28]);
      const ways = items.length === 1 && total <= 16 && turn % 2 ? [one, roomy, wide]
        : turn % 3 === 0 && items.length === 2 ? [fields, roomy, wide, bands]
          : turn % 3 === 1 && items.length > 1 ? [bands, roomy, wide, fields]
            : [roomy, wide, items.length > 1 ? bands : one];
      this.slide(name, texts, ways, { pictures: this.photos(i ? [] : pictures) });
    });
  }

  /** Draws every slide, checks the course and its words, and writes the course file. `expected` is every piece of the page course's text. */
  finish({ minutes, expected = [], out }) {
    const failures = [], used = new Map(), media = [], times = new Map();
    let number = 0, before;
    const sections = this.lessons.map((entry, l) => ({
      id: `lesson${String(l + 1).padStart(2, "0")}sec`, title: entry.title,
      slides: entry.slides.map((spec, i) => {
        let d, error = new Error("no way to draw it"), picture;
        const least = Math.min(...ANY.map(name => times.get(PHOTOS[name].id) ?? 0));
        const usable = spec.pictures ? [...spec.pictures.slice(0, 4), ...spec.pictures.slice(4).sort((a, b) => (times.get(a.id) ?? 0) - (times.get(b.id) ?? 0))].filter((p, k) => p.id !== before && (k < 4 || (times.get(p.id) ?? 0) <= least + 2)) : [undefined];
        drawing: for (const draw of spec.draws) for (picture of usable) {
          d = new Draw(l + 1, i + 1); error = undefined;
          try { draw(d, { title: spec.title }, picture); break drawing; } catch (e) { error = e; if (/too|fit|long/i.test(e.message) && !/photograph|head|people/i.test(e.message)) break; }
        }
        if (error) { failures.push(`lesson ${l + 1} slide ${i + 1} "${spec.title}": ${error.message.split("\n")[0]}`); return null; }
        const shown = d.objects.find(o => o.kind === "picture")?.media;
        before = shown ?? before;
        if (shown) { times.set(shown, (times.get(shown) ?? 0) + 1); used.set(shown, picture); }
        const made = { id: d.id, number: ++number, title: spec.title, design: d.design, background: d.background, objects: d.objects, panels: d.panels.map(({ order, ...panel }) => (void order, panel)), narration: { script: spec.say } };
        if (spec.voice) {
          const data = readFileSync(join(root, "public", spec.voice)), seconds = Math.round(mp3Seconds(data) * 1000) / 1000, key = `${String(l + 1).padStart(2, "0")}s${String(i + 1).padStart(2, "0")}`;
          media.push({ id: `audl${key}`, kind: "audio", src: spec.voice, type: "audio/mpeg", bytes: data.length, seconds });
          media.push({ id: `capl${key}`, kind: "captions", type: "text/vtt", bytes: 0, cues: captionsFromScript(spec.say, seconds) });
          Object.assign(made.narration, { media: `audl${key}`, captions: `capl${key}` });
        }
        const automatic = automaticOrder(made, id => used.get(id));
        if (d.order.length !== automatic.length || d.order.some((id, n) => id !== automatic[n])) made.readingOrder = [...d.order];
        return made;
      }),
    }));
    if (failures.length) throw new Error(`${failures.length} slides cannot be drawn:\n  ${failures.join("\n  ")}`);
    media.unshift(...[...used.values()].map(({ id, src, width, height, alt }) => ({ id, kind: "picture", src, type: "image/webp", bytes: statSync(join(root, "public", src)).size, width, height, alt })));
    const cover = sections[0].slides[0].objects.find(o => o.kind === "picture");
    const file = { format: "slide-course", version: 1, course: {
      id: this.id, slug: this.slug, title: set(this.title), summary: set(this.summary), minutes, language: this.language,
      cover: { media: cover.media, alt: cover.alt ?? used.get(cover.media).alt }, look: "dhs-1", resume: "offer", nextNumber: number + 1, values: [], sections, downloads: this.downloads, media,
    } };
    const checked = checkSlideFile(file);
    if (!checked.ok) throw new Error(`${checked.problems.length} problems:\n  ${checked.problems.slice(0, 30).join("\n  ")}`);
    const path = join(root, out ?? `docs/slide-courses/${this.slug}.slides.json`);
    writeFileSync(path, `${JSON.stringify(file, null, 1)}\n`);

    const slides = sections.flatMap(section => section.slides);
    const said = tidy(slides.flatMap(s => [s.title, s.narration.script, ...s.objects.flatMap(o => (o.kind === "question" ? (o.question.choices?.map(choice => choice.feedback ?? "") ?? o.question.items.map(item => item.text)) : []))]).join(" "));
    const missing = expected.filter(text => !said.includes(tidy(set(text))));
    const found = runChecks(file.course), kinds = {};
    for (const item of found) kinds[item.kind] = (kinds[item.kind] ?? 0) + 1;
    console.log(`${this.title}: ${number} slides in ${sections.length} lessons (${sections.map(s => s.slides.length).join(", ")}); ${used.size} pictures; ${minutes} minutes.`);
    console.log(`  ${expected.length - missing.length} of ${expected.length} pieces of the page course's text are in the slides word for word.`);
    for (const text of missing) console.log("  MISSING:", text.slice(0, 160));
    console.log(`  Slide builder's Check: ${found.length} items (${found.filter(item => item.stops).length} stop publishing) ${JSON.stringify(kinds)}`);
    const show = process.argv.includes("--items") ? found : found.filter(item => item.stops);
    for (const item of show) console.log(`   - ${item.kind} | ${item.where} | ${item.words}`);
    if (missing.length || found.some(item => item.stops)) process.exitCode = 1;
    return file;
  }
}
