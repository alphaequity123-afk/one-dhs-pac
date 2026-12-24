/**
 * The course as the player is given it (`window.SLIDE_COURSE`): what learners need and nothing else.
 *
 * - Author notes and the "say as" words are left out.
 * - Every file's address is the one the page can load (in a package, media/<id>.<ext>).
 * - Captions travel inside the data as cues, so they work when a web copy is opened from a folder, where browsers
 *   refuse to load caption files.
 * - Each slide carries its reading order, complete, and each narration its sentences and, where the timing is known,
 *   when each sentence starts.
 * - Each download says what its file is called once it is on the learner's computer.
 * - No slide numbers or counts: titles and on-screen words pass through `unnumbered` (unnumbered.ts).
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { sentenceStarts, splitSentences } from "./captions.ts";
import { type Design, designOf } from "./designs.ts";
import { effectiveOrder } from "./reading-order.ts";
import type { Cue, MediaItem, Narration, Panel, Section, Slide, SlideCourse } from "./schema.ts";
import { unnumbered, unnumberedWords } from "./unnumbered.ts";

export type LearnerMedia = Omit<MediaItem, "src" | "cues"> & { src: string; cues?: Cue[] };
export type LearnerNarration = Omit<Narration, "sayAs"> & {
  /** The script split into sentences, as captions and timing count them. */
  sentences: string[];
  /** When each sentence starts, in seconds, when the recording's length or captions are known. */
  starts?: number[];
};
export type LearnerPanel = Omit<Panel, "narration"> & { narration?: LearnerNarration };
export type LearnerSlide = Omit<Slide, "authorNote" | "narration" | "panels" | "readingOrder"> & {
  narration?: LearnerNarration;
  panels: LearnerPanel[];
  /** Every object the keyboard and screen readers reach, in order. Objects not listed are decorative. */
  order: string[];
  /** How the design shows the title: in a green or navy bar, large on its own, or not at all. */
  titleBar: Design["title"];
};
export type LearnerSection = Omit<Section, "slides"> & { slides: LearnerSlide[] };
/** `fileName` is what the file is called once a learner has it. */
export type LearnerDownload = SlideCourse["downloads"][number] & { fileName: string };
export type LearnerCourse = Omit<SlideCourse, "sections" | "media" | "downloads"> & { sections: LearnerSection[]; media: LearnerMedia[]; downloads: LearnerDownload[] };

export type LearnerFiles = {
  /** The address the page loads a media item from. */
  src(item: MediaItem): string;
  /** The cues of a captions item kept in a file (read and parsed by the caller). */
  cues(item: MediaItem): Cue[] | undefined;
};

/** A file's name on a learner's computer: its title with a hyphen for each space, without the marks Windows keeps for itself, and the ending of its address. */
export function fileNameOf(title: string, src: string | undefined): string {
  const ending = /\.[a-z0-9]{2,5}$/i.exec(src ?? "")?.[0].toLowerCase() ?? "";
  const plain = title.replace(/[:*?"<>|\u0000-\u001f]+/g, "").replace(/[\s\\/-]+/g, "-").replace(/^[-.]+|[-.]+$/g, "");
  return `${(ending && plain.toLowerCase().endsWith(ending) ? plain.slice(0, -ending.length) : plain) || "Download"}${ending}`;
}

/** The learner's copy of a course. The course itself is not changed. */
export function learnerCourse(course: SlideCourse, files: LearnerFiles): LearnerCourse {
  const media: LearnerMedia[] = course.media.map(item => {
    const { src: _src, cues: _cues, ...rest } = item;
    const cues = item.kind === "captions" ? item.cues ?? files.cues(item) : undefined;
    return { ...rest, src: item.src ? files.src(item) : "", ...(cues ? { cues } : {}) };
  });
  const byId = new Map(media.map(item => [item.id, item]));
  const lookup = (id: string) => byId.get(id);

  const narration = (entry: Narration | undefined): LearnerNarration | undefined => {
    if (!entry) return undefined;
    const { sayAs: _sayAs, ...rest } = entry;
    const sentences = splitSentences(entry.script);
    const recording = entry.media ? byId.get(entry.media) : undefined;
    const cues = entry.captions ? byId.get(entry.captions)?.cues ?? [] : [];
    const seconds = recording?.seconds ?? cues.at(-1)?.end;
    const starts = recording && seconds ? sentenceStarts(sentences, cues, seconds) : undefined;
    return { ...rest, sentences, ...(starts ? { starts } : {}) };
  };

  const slide = (item: Slide): LearnerSlide => {
    const { authorNote: _note, narration: spoken, panels, readingOrder: _order, ...rest } = item;
    const order = effectiveOrder(item, lookup);
    const learnerPanels = panels.map(({ narration: panelNarration, ...panel }) => {
      const said = narration(panelNarration);
      return { ...unnumberedWords(panel), ...(said ? { narration: said } : {}) };
    });
    const said = narration(spoken);
    return { ...unnumberedWords(rest), panels: learnerPanels, ...(said ? { narration: said } : {}), order, titleBar: designOf(item.design).title };
  };

  const sources = new Map(course.media.map(item => [item.id, item.src]));
  const downloads = course.downloads.map(entry => ({ ...entry, fileName: fileNameOf(entry.title, sources.get(entry.media)) }));
  return { ...course, media, downloads, sections: course.sections.map(entry => ({ ...entry, title: unnumbered(entry.title), slides: entry.slides.map(slide) })) };
}

/** Each slide in course order, with its section. */
export function courseSlides<T extends { slides: S[] }, S>(sections: T[]): { slide: S; section: T; index: number }[] {
  const all: { slide: S; section: T; index: number }[] = [];
  for (const section of sections) for (const slide of section.slides) all.push({ slide, section, index: all.length });
  return all;
}
