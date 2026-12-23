/**
 * Turns a slide-by-slide script, in the shape the Equity Analysis Toolkit's slide version was written in, into a slide
 * course and a report of what went where. One section for each lesson, one slide for each script slide, in order.
 * The narration is kept word for word; what the format has no place for goes into the slide's author note and the report.
 *
 * A script lesson is { lesson, title, slides: [...] }; each slide has id, kind, title, on_screen (the short lines shown),
 * narration (the full words spoken), and may have say_as, reuse_audio, practice, visual, note and source_blocks.
 *
 * Nothing here needs Node, so the same importer runs on a server, from the command line and in a page. It reads no
 * file itself: a recording a script names (reuse_audio) is asked for through `recording`, a lookup the caller hands
 * over. The command line and the website look in a folder of files (scripts/slides/import-script.ts); a page looks
 * wherever its own files are. With no lookup, every named recording is noted as one still to add.
 *
 * Imports here are relative, so Node can run this file as it is.
 */
import { captionsFromScript } from "./captions.ts";
import { DESIGNS, placeholderFor, type DesignId, type Placeholder, type PlaceholderRole } from "./designs.ts";
import { ID_PATTERN } from "./ids.ts";
import { LOOK_ID, TEXT_UNITS } from "./look.ts";
import { checkSlideFile, FORMAT, VERSION, type MediaItem, type Paragraph, type Question, type Section, type Slide, type SlideCourseFile, type SlideObject } from "./schema.ts";

export type ScriptPractice = { type: string; prompt?: string; items?: string[]; feedback?: string[]; [field: string]: unknown };
export type ScriptSlide = {
  id: string; kind: string; title: string; on_screen?: string[]; narration: string;
  say_as?: string; reuse_audio?: string; practice?: ScriptPractice;
  visual?: string; note?: string; source_blocks?: number[];
  [field: string]: unknown;
};
export type ScriptLesson = { lesson: number; title: string; slides: ScriptSlide[] };

/** A recording a script names, as the course will keep it: the address it loads from, its size and its length. */
export type FoundRecording = { src: string; type: "audio/mpeg" | "audio/mp4"; bytes: number; seconds: number };
/**
 * Finds a recording by the name a script gives it in reuse_audio, or answers null when it is not there. The answer
 * comes at once: a caller that has to wait for its files asks for each of `recordingsNamed(lessons)` first.
 */
export type RecordingLookup = (name: string) => FoundRecording | null;

export type ImportOptions = {
  id?: string; slug?: string; title?: string; summary?: string;
  /** Where a recording named in reuse_audio is looked for. Each one found becomes its slide's recording. */
  recording?: RecordingLookup;
};

/** Whether a value read from a file has the shape of a script lesson: a title, and slides with an id, a title and narration. */
export function isScriptLesson(value: unknown): value is ScriptLesson {
  const lesson = value as ScriptLesson;
  return Boolean(lesson) && typeof lesson === "object" && typeof lesson.title === "string" && Array.isArray(lesson.slides)
    && lesson.slides.every(slide => slide && typeof slide === "object" && typeof slide.id === "string" && typeof slide.title === "string" && typeof slide.narration === "string");
}

/** Every recording a script names, once each, in the order the slides name them. */
export function recordingsNamed(lessons: ScriptLesson[]): string[] {
  return [...new Set(lessons.flatMap(lesson => lesson.slides).map(slide => slide.reuse_audio).filter((name): name is string => typeof name === "string" && name.length > 0))];
}

/** One thing the reader of the report should know about a slide. */
export type ImportNote = { slide: string; title: string; note: string };
export type ImportReport = {
  sections: number;
  slides: number;
  /** Script kind → design, and how many slides took it. */
  designs: Record<string, { design: DesignId; slides: number }>;
  recordings: { found: number; toAdd: number; none: number };
  practice: { questions: number; sorts: number; cards: number; notPlaced: number };
  /** Each script field kept in author notes rather than placed on a slide, and the script slides it came from. */
  kept: Record<string, string[]>;
  notes: ImportNote[];
};

/** Script kinds and the design each becomes. Practice slides take the practice design whatever their kind. */
export const KIND_DESIGNS: Record<string, DesignId> = {
  title: "title",
  content: "title-and-text",
  photo: "text-and-picture",
  practice: "practice",
  summary: "summary",
  download: "title-and-text",
  credit: "title-and-text",
};

/** Fields the importer places. Everything else in a script slide is kept in the author note. */
const PLACED = new Set(["id", "kind", "title", "on_screen", "narration", "say_as", "reuse_audio", "practice"]);
/** Fields that are notes for the author by nature: kept in the author note, listed once in the report. */
const NOTE_FIELDS = new Set(["visual", "note", "source_blocks"]);

const PRACTICE_LABEL = /^optional practice\b/i;
const FITS = /^(right|correct|yes|exactly)\b/i;
const NUMBERED = /^\d{1,2}[.)]\s+/;
const CARD_PAIR = /^front:\s*(.+?)\s*\|\s*back:\s*(.+)$/i;

/** An id made from readable parts, unique in `used`: "l3s01" becomes "l3s01ttl" for its title, and so on. */
function idMaker() {
  const used = new Set<string>();
  return (...parts: (string | number)[]) => {
    let base = parts.join("").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!/^[a-z]/.test(base)) base = `s${base}`;
    base = base.padEnd(8, "0").slice(0, 14);
    let made = base, n = 1;
    while (used.has(made)) made = `${base}${n++}`;
    if (!ID_PATTERN.test(made)) throw new Error(`Could not make an id from ${parts.join(" ")}.`);
    used.add(made);
    return made;
  };
}

const same = (a: string, b: string) => a.replace(/\W+/g, " ").trim().toLowerCase() === b.replace(/\W+/g, " ").trim().toLowerCase();
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const show = (value: unknown) => typeof value === "string" ? value : JSON.stringify(value);

/** The lines a slide shows as paragraphs: a list when there are two or more, numbered when every line starts "1." */
function linesToParagraphs(lines: string[], list = true): Paragraph[] {
  if (lines.length === 1 || !list) return lines.map(text => ({ style: "body", runs: [{ text }] }));
  const numbered = lines.every(line => NUMBERED.test(line));
  return lines.map(line => ({ style: numbered ? "numbered" : "list", runs: [{ text: numbered ? line.replace(NUMBERED, "") : line }] }));
}

/**
 * How a slide's lines start: at the size and in the rows its design gives them, or smaller when there are more of them
 * than that leaves room for. Room is only reckoned here (a letter is about half as wide as it is high); the Check
 * measures the words as they are drawn.
 */
function startingLook(place: Placeholder, paragraphs: Paragraph[]): { size?: Placeholder["size"]; ruled?: true } {
  const start = place.size === "large" ? TEXT_UNITS.large : place.size ?? TEXT_UNITS.body;
  const height = (size: number) => paragraphs.reduce((total, { style, runs }) => {
    const wide = runs.reduce((length, run) => length + run.text.length, 0) * size / 2, room = place.box.w - (style === "body" ? 0 : size * 1.5);
    return total + Math.ceil(wide / room) * size * 1.3 + size / 2;
  }, 0);
  const size = [start, 40, 36, TEXT_UNITS.large].filter(entry => entry <= start).find(entry => height(entry) <= place.box.h);
  return size ? { size: size === TEXT_UNITS.large ? "large" : size, ...(place.ruled ? { ruled: true } : {}) } : {};
}

export function importScript(lessons: ScriptLesson[], options: ImportOptions = {}): { file: SlideCourseFile; report: ImportReport } {
  const makeId = idMaker();
  const media: MediaItem[] = [];
  const report: ImportReport = { sections: 0, slides: 0, designs: {}, recordings: { found: 0, toAdd: 0, none: 0 }, practice: { questions: 0, sorts: 0, cards: 0, notPlaced: 0 }, kept: {}, notes: [] };
  let number = 0, spoken = 0;

  const sections: Section[] = lessons.map(lesson => {
    report.sections++;
    const slides = lesson.slides.map(script => {
      report.slides++;
      const key = script.id;
      const note = (text: string) => report.notes.push({ slide: key, title: script.title, note: text });
      const authorNote: string[] = [`From script slide ${key} (${script.kind}).`];
      const keep = (field: string, text: string) => { authorNote.push(`${field}: ${text}`); (report.kept[field] ??= []).push(key); };
      const objects: SlideObject[] = [];
      const box = (design: DesignId, role: PlaceholderRole) => ({ ...placeholderFor(design, role)!.box });
      const nameOf = (design: DesignId, role: PlaceholderRole) => placeholderFor(design, role)!.name;

      // The design: by kind, and practice whenever the slide carries practice.
      let design: DesignId = script.practice ? "practice" : KIND_DESIGNS[script.kind] ?? "title-and-text";
      if (!script.practice && !(script.kind in KIND_DESIGNS)) note(`The kind "${script.kind}" has no design of its own; it became "Title and text".`);
      if (script.kind === "download") note("A download slide: add the file to the course's downloads, then link it here or let the learner find it under More.");
      if (script.kind === "credit") note("A credit slide: check that its addresses are written as links where they should be.");
      if (script.kind === "photo") note("Picture to add: the slide has a place for it on the right. The script's visual and note say which.");

      // What the slide shows: the title is drawn by the title object, the practice label by the player.
      const lines = (script.on_screen ?? []).filter(line => !same(line, script.title) && !PRACTICE_LABEL.test(line.trim()));

      const practice = script.practice ? placePractice(script, makeId, note) : null;
      if (script.practice && !practice) {
        design = KIND_DESIGNS[script.kind] && script.kind !== "practice" ? KIND_DESIGNS[script.kind] : "title-and-text";
        report.practice.notPlaced++;
        keep("practice", JSON.stringify(script.practice));
      }

      objects.push({ kind: "title", id: makeId(key, "ttl"), name: "Title", role: "title", box: box(design, "title") });
      if (practice) {
        objects.push({ ...practice, box: box("practice", "question"), role: "question", name: nameOf("practice", "question") });
        if (lines.length) keep("on_screen", `${lines.join(" / ")} (the practice shows its own instructions)`);
      } else if (lines.length) {
        const role: PlaceholderRole = design === "title" ? "subtitle" : "body", paragraphs = linesToParagraphs(lines, design !== "title");
        objects.push({ kind: "text", id: makeId(key, "txt"), name: nameOf(design, role), role, box: box(design, role), paragraphs, ...startingLook(placeholderFor(design, role)!, paragraphs) });
      } else if (script.practice) {
        objects.push({ kind: "text", id: makeId(key, "txt"), name: "Words", role: "body", box: box(design, "body"), paragraphs: [{ style: "body", runs: [{ text: script.practice.prompt?.trim() || script.title }] }] });
      }

      // Narration: the words exactly as written, a recording when the one named is found.
      const narration: NonNullable<Slide["narration"]> = { script: script.narration };
      spoken += words(script.narration);
      if (script.say_as) narration.sayAs = script.say_as;
      if (script.reuse_audio) {
        const found = options.recording?.(script.reuse_audio) ?? null;
        if (found) {
          const audio = makeId("aud", key), captions = makeId("cap", key);
          media.push({ id: audio, kind: "audio", src: found.src, type: found.type, bytes: found.bytes, seconds: found.seconds });
          media.push({ id: captions, kind: "captions", type: "text/vtt", bytes: 0, cues: captionsFromScript(script.narration, found.seconds) });
          Object.assign(narration, { media: audio, captions });
          report.recordings.found++;
          note("Recording found and used; its captions were made from the script. Listen, check them and mark them checked.");
        } else {
          report.recordings.toAdd++;
          keep("reuse_audio", `${script.reuse_audio} (not found)`);
          note(`Recording to add: ${script.reuse_audio} was not found.`);
        }
      } else report.recordings.none++;

      // Everything else stays with the author, word for word.
      const kept: string[] = [];
      for (const [field, value] of Object.entries(script)) {
        if (PLACED.has(field) || value === undefined) continue;
        keep(field, show(value));
        kept.push(field);
      }
      const unusual = kept.filter(field => !NOTE_FIELDS.has(field));
      if (unusual.length) note(`Kept in the author note, with no place in a slide: ${unusual.join(", ")}.`);

      (report.designs[script.kind] ??= { design, slides: 0 }).slides++;
      const slide: Slide = {
        id: makeId("slide", key), number: ++number, title: script.title, design, background: DESIGNS[design].background,
        objects, panels: [], narration, authorNote: authorNote.join("\n"),
      };
      return slide;
    });
    return { id: makeId("lesson", String(lesson.lesson).padStart(2, "0")), title: lesson.title, slides };
  });

  const title = options.title ?? lessons[0]?.title ?? "Imported course";
  const file: SlideCourseFile = {
    format: FORMAT, version: VERSION,
    course: {
      id: options.id ?? makeId("course", title),
      slug: options.slug ?? (title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60).replace(/-$/, "") || "imported-course"),
      title,
      summary: options.summary ?? `The slide version of ${title}: short points on each slide, with the full words read aloud.`,
      minutes: Math.max(1, Math.round(spoken / 150)),
      language: "en", look: LOOK_ID, resume: "offer",
      nextNumber: number + 1,
      values: [], sections, downloads: [], media,
    },
  };
  return { file, report };
}

/** The script's practice as a question or reveal cards, or null when it cannot be placed as written. */
function placePractice(script: ScriptSlide, makeId: (...parts: (string | number)[]) => string, note: (text: string) => void): SlideObject | null {
  const practice = script.practice!;
  const type = practice.type.toLowerCase().replace(/[_-]+/g, " ").trim();
  const items = practice.items ?? [], feedback = practice.feedback ?? [];
  const prompt = practice.prompt?.trim() || script.title;
  const key = script.id;
  const base = { id: makeId(key, "prc"), name: "Practice question", box: { x: 0, y: 0, w: 1, h: 1 } };

  if (type === "multiple choice") {
    if (items.length < 2 || items.length > 8 || feedback.length !== items.length) {
      note(`Practice not placed: a question needs 2 to 8 answers, each with its feedback (this one has ${items.length} answers and ${feedback.length} feedback lines).`);
      return null;
    }
    let fits = feedback.map(text => FITS.test(text.trim()));
    // When no feedback says so, the script's note may name the answer that fits: "The strongest answer is the second choice."
    const named = fits.some(Boolean) ? null : namedChoice(script.note);
    if (named !== null && named < items.length) {
      fits = items.map((_, n) => n === named);
      note(`The answer that fits (choice ${named + 1}) was read from the script's note. Check it in the editor.`);
    }
    const count = fits.filter(Boolean).length;
    const choices = items.map((text, n) => ({ id: makeId(key, "ch", n + 1), text, feedback: feedback[n], ...(fits[n] ? { fits: true as const } : {}) }));
    if (count === 0) note("No answer's feedback starts with \"Right\", \"Correct\", \"Yes\" or \"Exactly\", so none is marked as the one that fits. Mark it in the editor.");
    const question: Question = count > 1 ? { type: "choose-all", prompt, choices } : { type: "choose-one", prompt, choices };
    if (count > 1) note(`${count} answers fit, so this became a "choose all that apply" question.`);
    return { ...base, kind: "question", question };
  }

  if (type === "sorting") {
    const groupNames = [...new Set(feedback.map(text => text.trim()))];
    if (feedback.length !== items.length || groupNames.length < 2 || groupNames.length > 4 || items.length < 2 || items.length > 12) {
      note(`Practice not placed: sorting needs 2 to 12 statements, each with its group, and 2 to 4 groups (this one has ${items.length} statements and ${groupNames.length} groups).`);
      return null;
    }
    const groups = groupNames.map((name, n) => ({ id: makeId(key, "gr", n + 1), name }));
    const question: Question = {
      type: "sort", prompt,
      groups,
      items: items.map((text, n) => ({ id: makeId(key, "it", n + 1), text, group: groups[groupNames.indexOf(feedback[n].trim())].id })),
    };
    return { ...base, kind: "question", question };
  }

  if (type === "flip cards") {
    // Fronts in items and backs in feedback, matched by place; or "Front: ... | Back: ..." in each item.
    const pairs = feedback.length === items.length && items.length
      ? items.map((front, n) => [front, feedback[n]] as const)
      : !feedback.length && items.every(item => CARD_PAIR.test(item)) ? items.map(item => { const [, front, back] = CARD_PAIR.exec(item)!; return [front, back] as const; }) : null;
    if (!pairs || pairs.length < 2 || pairs.length > 8) {
      note(`Practice not placed: reveal cards need 2 to 8 cards, each with a front and a back (this one has ${items.length} fronts and ${feedback.length} backs).`);
      return null;
    }
    if (!feedback.length) note('Card fronts and backs were read from "Front: ... | Back: ..." in each item.');
    return { ...base, name: "Reveal cards", kind: "cards", prompt, cards: pairs.map(([front, back], n) => ({ id: makeId(key, "cd", n + 1), front, back })) };
  }

  note(`Practice not placed: the type "${practice.type}" is not one the importer knows.`);
  return null;
}

const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"];
/** The choice a note names as the best answer, counted from 0: "best answer: choice 2", "the second choice is the strongest answer". */
export function namedChoice(note: string | undefined): number | null {
  if (!note) return null;
  const ordinal = `(${ORDINALS.join("|")}) choice`;
  const found = new RegExp(`(?:strongest|best) answer(?: is|:)\\s*(?:the\\s+)?(?:${ordinal}|choice (\\d))`, "i").exec(note)
    ?? new RegExp(`the ${ordinal} is the (?:strongest|best) answer`, "i").exec(note);
  if (!found) return null;
  return found[1] ? ORDINALS.indexOf(found[1].toLowerCase()) : Number(found[2]) - 1;
}

/** The report as a short plain page for the author. */
export function reportText(report: ImportReport, title: string): string {
  const lines = [
    `# Import report: ${title}`,
    "",
    `${report.slides} slides in ${report.sections} sections, one slide for each script slide, in order. Narration is kept word for word.`,
    "",
    "## Designs",
    "",
    ...Object.entries(report.designs).map(([kind, { design, slides }]) => `- ${kind}: ${slides} ${slides === 1 ? "slide" : "slides"}, ${DESIGNS[design].name}`),
    "",
    "## Recordings",
    "",
    `- Found and used: ${report.recordings.found}`,
    `- To add (named in the script, not found): ${report.recordings.toAdd}`,
    `- To record: ${report.recordings.none}`,
    "",
    "## Practice",
    "",
    `- Questions: ${report.practice.questions}`,
    `- Sorting: ${report.practice.sorts}`,
    `- Reveal cards: ${report.practice.cards}`,
    `- Not placed (kept in the author note): ${report.practice.notPlaced}`,
    "",
    "## Kept in the author notes",
    "",
    "Each slide's author note starts with the script slide it came from, then keeps, word for word, every field that has no place on the slide:",
    "",
    ...Object.entries(report.kept).map(([field, slides]) => `- ${field}: ${slides.length} ${slides.length === 1 ? "slide" : "slides"} (${slides.length > 12 ? `${slides.slice(0, 12).join(", ")} and ${slides.length - 12} more` : slides.join(", ")})`),
    "",
    "## Slide by slide",
    "",
    ...(report.notes.length ? report.notes.map(entry => `- ${entry.slide}, ${entry.title}: ${entry.note}`) : ["Nothing to report."]),
    "",
  ];
  return lines.join("\n");
}

/** Counts each kind of practice placed, once the course is built. */
function countPractice(file: SlideCourseFile, report: ImportReport) {
  for (const section of file.course.sections) for (const slide of section.slides) for (const object of slide.objects) {
    if (object.kind === "cards") report.practice.cards++;
    if (object.kind === "question") object.question.type === "sort" ? report.practice.sorts++ : report.practice.questions++;
  }
}

/** Imports, counts and checks: the result always passes the slide course checks, or this throws with the problems. */
export function importChecked(lessons: ScriptLesson[], options: ImportOptions = {}) {
  const { file, report } = importScript(lessons, options);
  countPractice(file, report);
  const checked = checkSlideFile(file);
  if (!checked.ok) throw new Error(`The imported course does not pass the checks:\n${checked.problems.join("\n")}`);
  return { file, report };
}
