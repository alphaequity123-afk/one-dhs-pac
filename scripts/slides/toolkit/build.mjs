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
import { mp3Seconds } from "../../../lib/courses/builder/media.ts";
import { captionsFromScript } from "../../../lib/slides/captions.ts";
import { automaticOrder, panelsOpenedBy } from "../../../lib/slides/reading-order.ts";
import { checkSlideFile } from "../../../lib/slides/schema.ts";
import { Draw } from "./kit.mjs";
import * as layouts from "./layouts.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const storyboard = join(root, "docs/slide-courses/toolkit-storyboard");
const out = join(root, "docs/slide-courses/equity-analysis-toolkit.slides.json");
const publicFolder = join(root, "public");
const two = n => String(n).padStart(2, "0");

// storyboard.json is the finished storyboard: it names each slide's layout. The lesson-NN.json files beside it are in
// the importer's simpler shape and are not read here.
const { lessons } = JSON.parse(readFileSync(join(storyboard, "storyboard.json"), "utf8"));

// ---------------------------------------------------------------------------------------------------------------
// The page course's own files

const bytes = src => statSync(join(publicFolder, src)).size;

/**
 * Each lesson's photograph: what it shows, and where its people are, so no face is cut when it is trimmed.
 * `faces` is the band the faces take, from the top of the highest head to the lowest chin, as shares of the height.
 * `tall` is the share of the width to centre on when the photograph is trimmed to a tall half.
 */
const PHOTOS = {
  1: { alt: "Three colleagues talk through a proposal at a table with a laptop.", faces: [0.17, 0.53], tall: 0.62 },
  2: { alt: "Two colleagues work through a document together.", faces: [0.07, 0.48], tall: 0.56 },
  3: { alt: "Three colleagues plan an analysis around a laptop.", faces: [0.16, 0.56], tall: 0.3 },
  4: { alt: "Two colleagues write a list together at a table.", faces: [0.08, 0.44], tall: 0.5 },
  5: { alt: "A presenter points to bar charts on a screen while two colleagues take notes.", faces: [0.01, 0.38], tall: 0.72 },
  6: { alt: "Two people smile and talk in a community kitchen.", faces: [0.05, 0.5], tall: 0.5 },
  7: { alt: "Three colleagues compare options together at a table.", faces: [0.08, 0.48], tall: 0.6 },
  8: { alt: "Three colleagues talk at a table with a laptop and notebooks.", faces: [0.1, 0.5], tall: 0.5 },
  9: { alt: "Two colleagues work together at a laptop.", faces: [0.03, 0.54], tall: 0.5 },
  10: { alt: "Two colleagues review notes together at a desk.", faces: [0.07, 0.54], tall: 0.52 },
  11: { alt: "Two colleagues review a printed chart at a table.", faces: [0.04, 0.43], tall: 0.5 },
  12: { alt: "Three colleagues talk around a table with a laptop.", faces: [0.17, 0.53], tall: 0.5 },
  13: { alt: "Two colleagues plan next steps together at a table.", faces: [0.07, 0.53], tall: 0.5 },
};
const PHOTO_SHAPE = 2560 / 1707;

const media = [];
const coverSrc = "/equity-toolkit-player/images/cover.webp";
const cover = { id: "piccover01", alt: "A woman leads a meeting at the head of a conference table. The whiteboard reads “Nothing about us without us.”" };
media.push({ id: cover.id, kind: "picture", src: coverSrc, type: "image/webp", bytes: bytes(coverSrc), width: 3840, height: 1748, alt: cover.alt });
const photos = {};
for (const [lesson, photo] of Object.entries(PHOTOS)) {
  const src = `/equity-toolkit-player/photos/lesson-${two(lesson)}-2560.webp`;
  const id = `picphoto${two(lesson)}`;
  media.push({ id, kind: "picture", src, type: "image/webp", bytes: bytes(src), width: 2560, height: 1707, alt: photo.alt });
  photos[lesson] = { id, ...photo, shape: PHOTO_SHAPE };
}

/** The recordings the storyboard names, under the names the page course keeps them by. */
const RECORDINGS = { "L1-S01": "lesson-01-introduction", "L14-S13": "course-closing" };
for (let lesson = 2; lesson <= 14; lesson++) RECORDINGS[`L${lesson}-S01`] = `lesson-${two(lesson)}-introduction`;
const WITH_MUSIC = new Set(["L1-S01", "L14-S13"]);

const DOWNLOADS = {
  "L14-S14": { id: "docsheetword", name: "Equity-Analysis-Planning-Sheet.docx", title: "Planning sheet (Word)", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  "L14-S15": { id: "docsheetpdf1", name: "Equity-Analysis-Planning-Sheet.pdf", title: "Planning sheet (PDF)", type: "application/pdf" },
};
const downloads = [];
for (const file of Object.values(DOWNLOADS)) {
  const src = `/equity-toolkit-player/downloads/${file.name}`;
  media.push({ id: file.id, kind: "document", src, type: file.type, bytes: bytes(src), title: file.title });
  downloads.push({ id: `${file.id}dl`, title: file.title, media: file.id });
}

// ---------------------------------------------------------------------------------------------------------------
// One slide

/** The design and background each kind of storyboard slide is drawn on. */
function designOf(s) {
  const key = `${s.kind}|${s.layout}`;
  switch (key) {
    case "title|course cover": case "summary|course cover": case "statement|statement": return ["title", "navy"];
    case "title|lesson title": return ["opener", "navy"];
    case "summary|closing": return ["title", "white"];
    case "summary|summary": return ["summary", "light"];
    case "photo|photo": return ["picture-with-caption", "white"];
    case "photo|photo half": return ["text-and-picture", "white"];
    case "practice|flip cards": case "practice|question": case "practice|sorting": return ["practice", "white"];
    default: return ["title-and-text", "white"];
  }
}

function drawSlide(d, s, lesson, before) {
  const shared = { cover, photos };
  switch (`${s.kind}|${s.layout}`) {
    case "title|course cover": return layouts.cover(d, s, shared);
    case "summary|course cover": return layouts.cover(d, s, shared, true);
    case "title|lesson title": return layouts.lessonTitle(d, s, lesson, shared);
    case "photo|photo": return layouts.photo(d, s, lesson, shared);
    case "photo|photo half": return layouts.photoHalf(d, s, lesson, shared);
    case "content|objectives": return layouts.objectives(d, s);
    case "statement|statement": return layouts.statement(d, s);
    case "summary|summary": return layouts.summary(d, s);
    case "summary|closing": return layouts.closing(d, s);
    case "your_turn|your turn": return layouts.yourTurn(d, s);
    case "download|download": return layouts.download(d, s, DOWNLOADS[s.id]);
    case "credit|credit": return layouts.credit(d, s);
    case "practice|flip cards": return layouts.flipCards(d, s);
    case "practice|question": return layouts.question(d, s);
    case "practice|sorting": return layouts.sorting(d, s);
    case "content|designed": {
      const draw = layouts.DESIGNED[s.id];
      if (!draw) throw new Error(`${s.id} has no layout.`);
      return draw(d, s, before);
    }
    default: throw new Error(`${s.id}: no layout for a "${s.kind}" slide with the "${s.layout}" layout.`);
  }
}

const lookup = id => media.find(item => item.id === id);
const report = { slides: 0, recordings: 0, ownOrder: 0, perLesson: [] };
let number = 0;

const sections = lessons.map((lesson, l) => {
  const lessonNumber = l + 1;
  const slides = lesson.slides.map((s, i) => {
    const d = new Draw(lessonNumber, i + 1);
    drawSlide(d, s, lessonNumber, lesson.slides[i - 1]);
    const [design, background] = designOf(s);

    const panels = d.panels.map(({ order, ...panel }) => panel);
    const slide = { id: d.id, number: ++number, title: s.title, design, background, objects: d.objects, panels };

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
    if (s.practice) note.push(`On screen in the storyboard: ${s.on_screen.join(" / ")}`, `Practice prompt in the storyboard: ${s.practice.prompt}`);
    if (s.reuse_audio) note.push(`Recording named in the storyboard: ${s.reuse_audio}. Linked to the page course's file ${recording}.mp3; its captions were made from the script.`);
    if (s.source_blocks?.length) note.push(`Source blocks: ${s.source_blocks.join(", ")}`);
    slide.authorNote = note.join("\n");
    report.slides++;
    return slide;
  });
  report.perLesson.push(slides.length);
  return { id: `lesson${two(lessonNumber)}sec`, title: `Lesson ${lessonNumber}: ${lesson.title}`, slides };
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
    cover: { media: cover.id, alt: cover.alt },
    look: "dhs-1",
    resume: "offer",
    nextNumber: number + 1,
    values: [],
    sections,
    downloads,
    media,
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
