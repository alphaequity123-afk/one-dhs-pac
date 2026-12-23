/**
 * Builds the slide course of the DHS Equity Analysis Toolkit from its storyboard.
 *
 * Reads docs/slide-courses/toolkit-storyboard/storyboard.json (14 lessons, 277 slides) and writes
 * docs/slide-courses/equity-analysis-toolkit.slides.json: one section for each lesson and one slide for each storyboard
 * slide, in order. The words on each slide, the practice content and the narration are the storyboard's. The pictures,
 * recordings and downloads are the page course's own files in public/equity-toolkit-player/.
 *
 * Usage: node scripts/slides/toolkit/build.mjs [--check]
 *   --check builds the course and compares it with the saved file without writing.
 *
 * What the format has no place for (the visual description, the note, the source blocks) is kept in each slide's
 * author note, which is never exported.
 */
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { mp3Seconds } from "../../../lib/slides/mp3.ts";
import { captionsFromScript } from "../../../lib/slides/captions.ts";
import { automaticOrder, panelsOpenedBy } from "../../../lib/slides/reading-order.ts";
import { checkSlideFile } from "../../../lib/slides/schema.ts";
import * as compose from "./compose.mjs";
import { Draw, typeset } from "./kit.mjs";
import * as layouts from "./layouts.mjs";
import { GOALS, KEEP, OPENERS, SLIDES } from "./lessons.mjs";
import { COVER, PHOTOS, SHEET } from "./photos.mjs";

Draw.paper = true;
const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const storyboard = join(root, "docs/slide-courses/toolkit-storyboard");
const out = join(root, "docs/slide-courses/equity-analysis-toolkit.slides.json");
const publicFolder = join(root, "public");
const two = n => String(n).padStart(2, "0");

// storyboard.json is the finished storyboard: it names each slide's layout. The lesson-NN.json files beside it are in
// the importer's simpler shape and are not read here.
const { lessons } = JSON.parse(readFileSync(join(storyboard, "storyboard.json"), "utf8"));

/** The storyboard types straight quotation marks and apostrophes: on a slide they are set as print sets them. */
const set = value => (typeof value === "string" ? typeset(value)
  : Array.isArray(value) ? value.map(set)
    : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, set(entry)])) : value);
const onSlide = board => board && { ...board, title: set(board.title), on_screen: set(board.on_screen), practice: set(board.practice) };

// ---------------------------------------------------------------------------------------------------------------
// The page course's own files

const bytes = src => statSync(join(publicFolder, src)).size;

const media = [];
/** The recordings the storyboard names, under the names the page course keeps them by. */
const RECORDINGS = { "L1-S01": "lesson-01-introduction", "L14-S13": "course-closing" };
for (let lesson = 2; lesson <= 14; lesson++) RECORDINGS[`L${lesson}-S01`] = `lesson-${two(lesson)}-introduction`;
const WITH_MUSIC = new Set(["L1-S01", "L14-S13"]);

const DOWNLOADS = {
  "L14-S14": { id: "docsheetword", name: "Equity-Analysis-Planning-Sheet.docx", title: "Equity Analysis Planning Sheet", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  "L14-S15": { id: "docsheetpdf1", name: "Equity-Analysis-Planning-Sheet.pdf", title: "Equity Analysis Planning Sheet", type: "application/pdf" },
};
const downloads = [];
for (const file of Object.values(DOWNLOADS)) {
  const src = `/equity-toolkit-player/downloads/${file.name}`;
  media.push({ id: file.id, kind: "document", src, type: file.type, bytes: bytes(src), title: file.title });
  downloads.push({ id: `${file.id}dl`, title: file.title, media: file.id });
}

// ---------------------------------------------------------------------------------------------------------------
// One slide

/**
 * Draws a slide. Most have a composition of their own in lessons.mjs; the rest are the slides every lesson has. Each
 * composition names the engine's design it stands on.
 */
function drawSlide(d, s, lesson, before) {
  if (SLIDES[s.id]) return SLIDES[s.id](d, s, before);
  switch (s.layout) {
    case "course cover": return layouts.cover(d, s, COVER, s.kind === "summary");
    case "lesson title": return layouts.lessonTitle(d, s, lesson, PHOTOS[two(lesson)], OPENERS[lesson]);
    case "objectives": { const [name, trim] = GOALS[lesson]; return compose.goals(d, s, PHOTOS[name], trim); }
    case "summary": { const [name, trim] = KEEP[lesson]; return compose.summary(d, s, PHOTOS[name], trim); }
    case "statement": return compose.statement(d, s);
    case "your turn": return compose.yourTurn(d, s);
    case "flip cards": return layouts.flipCards(d, s);
    case "question": return layouts.question(d, s);
    case "sorting": return layouts.sorting(d, s);
    default: throw new Error(`${s.id} has no composition in lessons.mjs, and no slide of the "${s.layout}" kind has one.`);
  }
}

const lookup = id => media.find(item => item.id === id) ?? (id === COVER.id ? COVER : [...Object.values(PHOTOS), ...SHEET].find(picture => picture.id === id));
const report = { slides: 0, recordings: 0, ownOrder: 0, perLesson: [] };
let number = 0;
/** Slides whose words do not fit where they are put: all of them are named at once, and nothing is written. */
const unfit = [];

const sections = lessons.map((lesson, l) => {
  const lessonNumber = l + 1;
  const slides = lesson.slides.map((board, i) => {
    const d = new Draw(lessonNumber, i + 1), s = onSlide(board);
    try { drawSlide(d, s, lessonNumber, onSlide(lesson.slides[i - 1])); } catch (error) { unfit.push(error.message.startsWith(d.id) ? `${s.id}: ${error.message}` : `${s.id}: ${error.stack.split("\n").slice(0, 3).join(" ")}`); }
    if (!d.design) unfit.push(`${s.id}: its composition names no design.`);

    const panels = d.panels.map(({ order, ...panel }) => panel);
    const slide = { id: d.id, number: ++number, title: s.title, design: d.design, background: d.background, objects: d.objects, panels };

    // Narration: the storyboard's words, and its recording where the page course has it.
    const narration = { script: s.narration };
    if (s.say_as) narration.sayAs = s.say_as;
    const recording = RECORDINGS[s.id];
    if (recording) {
      const src = `/equity-toolkit-player/audio/${recording}.mp3`;
      const data = readFileSync(join(publicFolder, src));
      const seconds = Math.round(mp3Seconds(data) * 1000) / 1000;
      const audio = `audl${two(lessonNumber)}s${two(i + 1)}`, captions = `capl${two(lessonNumber)}s${two(i + 1)}`;
      media.push({ id: audio, kind: "audio", src, type: "audio/mpeg", bytes: data.length, seconds });
      media.push({ id: captions, kind: "captions", type: "text/vtt", bytes: 0, cues: captionsFromScript(s.narration, seconds) });
      Object.assign(narration, { media: audio, captions });
      if (WITH_MUSIC.has(s.id)) narration.note = "Music plays with the narration.";
      report.recordings++;
    }
    slide.narration = narration;

    // The order the slide is read in, kept only where it differs from the automatic one.
    const panelOrder = new Map(d.panels.map(panel => [panel.id, panel.order]));
    const byId = new Map(d.objects.map(object => [object.id, object]));
    const wanted = [];
    for (const id of d.order) {
      wanted.push(id);
      for (const panelId of panelsOpenedBy(byId.get(id))) wanted.push(...(panelOrder.get(panelId) ?? []));
    }
    const automatic = automaticOrder(slide, lookup);
    if (wanted.length !== automatic.length || wanted.some((id, n) => id !== automatic[n])) {
      slide.readingOrder = wanted;
      report.ownOrder++;
    }

    // Everything else stays with the author, word for word.
    const note = [`Storyboard ${s.id} (${s.kind}, ${s.layout}).`];
    if (s.visual) note.push(`Visual: ${s.visual}`);
    if (s.note) note.push(`Note: ${s.note}`);
    if (s.practice) note.push(`On screen in the storyboard: ${board.on_screen.join(" / ")}`, `Practice prompt in the storyboard: ${board.practice.prompt}`);
    if (s.reuse_audio) note.push(`Recording named in the storyboard: ${s.reuse_audio}. Linked to the page course's file ${recording}.mp3; its captions were made from the script.`);
    if (s.source_blocks?.length) note.push(`Source blocks: ${s.source_blocks.join(", ")}`);
    slide.authorNote = note.join("\n");
    report.slides++;
    return slide;
  });
  report.perLesson.push(slides.length);
  return { id: `lesson${two(lessonNumber)}sec`, title: `Lesson ${lessonNumber}: ${set(lesson.title)}`, slides };
});

// A photograph tires when it comes back too soon: never on two slides in a row, and at most twice in a lesson.
sections.forEach((section, l) => {
  const times = new Map();
  let before = [];
  section.slides.forEach((slide, i) => {
    const now = slide.objects.filter(object => object.kind === "picture" && !SHEET.some(page => page.id === object.media)).map(object => object.media);
    for (const id of now) {
      times.set(id, (times.get(id) ?? 0) + 1);
      if (before.includes(id)) unfit.push(`L${l + 1}-S${two(i + 1)}: ${id} is on the slide before it, too.`);
      if (times.get(id) > 2) unfit.push(`L${l + 1}-S${two(i + 1)}: ${id} is on a third slide of the lesson.`);
    }
    before = now;
  });
});

if (unfit.length) {
  console.error(`${unfit.length} slides cannot be drawn:\n  ${unfit.join("\n  ")}`);
  process.exit(1);
}

// The pictures the slides use, in the order they first use them.
const known = new Map([COVER, ...Object.values(PHOTOS), ...SHEET].map(picture => [picture.id, picture]));
const used = new Set([COVER.id, ...sections.flatMap(section => section.slides).flatMap(slide => slide.objects.flatMap(object => (object.kind === "picture" ? [object.media] : [])))]);
const pictureItems = [...used].map(id => {
  const { src, width, height, alt } = known.get(id);
  return { id, kind: "picture", src, type: "image/webp", bytes: bytes(src), width, height, alt };
});

const file = {
  format: "slide-course", version: 1,
  course: {
    id: "equitytoolkit",
    slug: "equity-analysis-toolkit",
    title: "DHS Equity Analysis Toolkit",
    shortTitle: "Equity Analysis Toolkit",
    summary: "Bring equity into your everyday work. Use evidence and people’s experiences to make decisions that improve access.",
    language: "en",
    cover: { media: COVER.id, alt: COVER.alt },
    look: "dhs-1",
    resume: "offer",
    nextNumber: number + 1,
    values: [],
    sections,
    downloads,
    media: [...pictureItems, ...media],
  },
};

const checked = checkSlideFile(file);
if (!checked.ok) {
  console.error(`${checked.problems.length} problems:`);
  for (const problem of checked.problems.slice(0, 60)) console.error(`  ${problem}`);
  process.exit(1);
}

const text = `${JSON.stringify(file, null, 1)}\n`;
if (process.argv.includes("--check")) {
  const same = readFileSync(out, "utf8") === text;
  console.log(same ? "The saved course matches the storyboard." : "The saved course differs from what the storyboard builds. Run the build again.");
  process.exit(same ? 0 : 1);
}
writeFileSync(out, text);
console.log(`Wrote ${out.replace(`${root}/`, "")}: ${report.slides} slides in ${sections.length} lessons (${report.perLesson.join(", ")}); ${report.recordings} with a recording, ${report.slides - report.recordings} without; ${report.ownOrder} with their own reading order; ${(text.length / 1e6).toFixed(2)} MB.`);
