/**
 * Narration in the Slide builder (docs/SLIDE-BUILDER.md, "Narration"): the script is the transcript, captions made
 * from the script start a cue at every sentence, WebVTT comes back out as it went in, SRT is changed to WebVTT, each
 * cue can be nudged and retimed, and objects timed to a sentence get that sentence's start in the player.
 */
import { describe, expect, it } from "vitest";
import { CAPTION_LINE, captionsFromScript, readVtt, sentenceStarts, splitSentences, srtToVtt, writeVtt, type Cue } from "../lib/slides/captions";
import { apply, findSlide, locate, spokenSeconds, type Applied, type Change } from "../lib/slides/draft";
import { learnerCourse } from "../lib/slides/learner";
import { captionsToCheck } from "../lib/slides/checks";
import { checkSlideCourse, type MediaItem, type SlideCourse } from "../lib/slides/schema";
import { exampleCourse } from "./slides-player-scripts";

function seeded(seed = 5) {
  let s = seed;
  return (limit: number) => { s = (s * 1103515245 + 12345) % 2147483648; return s % limit; };
}
const options = () => ({ random: seeded(), used: new Set<string>() });
function ok(result: Applied) {
  if (!result.ok) throw new Error(`Refused: ${result.problem}`);
  expect(checkSlideCourse(result.course).ok).toBe(true);
  return result;
}
function refused(course: SlideCourse, change: Change): string {
  const before = JSON.stringify(course);
  const result = apply(course, change, options());
  expect(result.ok).toBe(false);
  expect(JSON.stringify(course)).toBe(before);
  return (result as { problem: string }).problem;
}

const SLIDE = "slidecard1";
const SCRIPT = "Equity work starts with who is affected. Name the groups, not only the average! Who was asked? Then list the voices still missing from the plan, and ask them while the plan is still open to change.";
const narrationOf = (course: SlideCourse, panel?: string) => {
  const slide = findSlide(course, SLIDE)!.slide;
  return panel ? slide.panels.find(entry => entry.id === panel)!.narration : slide.narration;
};
const captionsOf = (course: SlideCourse, panel?: string): MediaItem => course.media.find(item => item.id === narrationOf(course, panel)!.captions)!;
const RECORDING: Omit<MediaItem, "id"> = { kind: "audio", src: "/audio/example-narration.mp3", type: "audio/mpeg", bytes: 120_000, seconds: 18.4, title: "example-narration.mp3" };

const order = (course: SlideCourse, id: string) => course.sections.flatMap(section => section.slides).findIndex(entry => entry.id === id);

function withNarration() {
  let course = ok(apply(exampleCourse(), { do: "narration", slide: SLIDE, script: SCRIPT }, options())).course;
  const media = ok(apply(course, { do: "add-media", item: RECORDING }, options()));
  course = ok(apply(media.course, { do: "narration", slide: SLIDE, media: media.created! }, options())).course;
  return { course, recording: media.created! };
}

describe("the script", () => {
  it("is added, changed and kept as the slide's exact words for the transcript", () => {
    const { course } = withNarration();
    expect(narrationOf(course)).toMatchObject({ script: SCRIPT });
    const learner = learnerCourse(course, { src: item => item.src ?? "", cues: () => undefined });
    const slide = learner.sections.flatMap(section => section.slides).find(entry => entry.id === SLIDE)!;
    expect(slide.narration!.script).toBe(SCRIPT);
    expect(slide.narration!.sentences).toEqual(splitSentences(SCRIPT));
    expect(refused(exampleCourse(), { do: "narration", slide: SLIDE, note: "Soft music plays." })).toMatch(/Write the script first/);
    expect(refused(course, { do: "narration", slide: SLIDE, script: "  " })).toMatch(/Write some words/);
    const noted = ok(apply(course, { do: "narration", slide: SLIDE, note: "Soft music plays under the words." }, options())).course;
    expect(narrationOf(noted)!.note).toBe("Soft music plays under the words.");
  });

  it("lives on panels too, and panel objects are never timed", () => {
    let course = exampleCourse();
    const panel = ok(apply(course, { do: "add-panel", slide: SLIDE, kind: "panel" }, options()));
    course = ok(apply(panel.course, { do: "narration", slide: SLIDE, panel: panel.created!, script: "A word about this panel." }, options())).course;
    expect(narrationOf(course, panel.created!)!.script).toBe("A word about this panel.");
    const inside = ok(apply(course, { do: "add-object", slide: SLIDE, panel: panel.created!, kind: "text" }, options()));
    expect(refused(inside.course, { do: "edit-object", slide: SLIDE, object: inside.created!, patch: { cue: 1 } })).toMatch(/cannot be timed/);
  });
});

describe("captions from the script", () => {
  it("start a cue at every sentence, two lines of about 42 characters, spread over the recording by length", () => {
    const { course } = withNarration();
    const made = ok(apply(course, { do: "captions-from-script", slide: SLIDE }, options()));
    const cues = captionsOf(made.course).cues!;
    expect(made.label).toBe(`Made ${cues.length} captions from the script`);
    const sentences = splitSentences(SCRIPT);
    // Each sentence's first words open a cue.
    for (const sentence of sentences) expect(cues.some(cue => cue.text.replace(/\n/g, " ").startsWith(sentence.slice(0, 20)))).toBe(true);
    expect(cues.length).toBeGreaterThan(sentences.length);
    for (const cue of cues) {
      const lines = cue.text.split("\n");
      expect(lines.length).toBeLessThanOrEqual(2);
      for (const line of lines) expect(line.length).toBeLessThanOrEqual(CAPTION_LINE + 8);
    }
    expect(cues[0].start).toBe(0);
    expect(cues.at(-1)!.end).toBe(18.4);
    for (let i = 1; i < cues.length; i++) {
      expect(cues[i].start).toBe(cues[i - 1].end);
      expect(cues[i].start).toBeGreaterThan(cues[i - 1].start);
    }
    // Longer cues get more time.
    const perCharacter = cues.map(cue => (cue.end - cue.start) / cue.text.replace(/\n/g, " ").length);
    expect(Math.max(...perCharacter) / Math.min(...perCharacter)).toBeLessThan(1.5);
    expect(narrationOf(made.course)!.captionsChecked).toBeUndefined();
  });

  it("use the script's speaking time when there is no recording yet, and are made again in the same item", () => {
    let course = ok(apply(exampleCourse(), { do: "narration", slide: SLIDE, script: SCRIPT }, options())).course;
    course = ok(apply(course, { do: "captions-from-script", slide: SLIDE }, options())).course;
    const first = captionsOf(course);
    expect(first.cues!.at(-1)!.end).toBe(spokenSeconds(SCRIPT));
    expect(first).toMatchObject({ kind: "captions", type: "text/vtt" });
    course = ok(apply(course, { do: "narration", slide: SLIDE, script: "A shorter script. Two sentences." }, options())).course;
    course = ok(apply(course, { do: "captions-from-script", slide: SLIDE }, options())).course;
    expect(captionsOf(course).id).toBe(first.id);
    expect(captionsOf(course).cues!.map(cue => cue.text)).toEqual(["A shorter script.", "Two sentences."]);
  });
});

describe("caption files", () => {
  const VTT = "WEBVTT\n\n00:00:00.000 --> 00:00:02.500\nEquity work starts with\nwho is affected.\n\n00:00:02.500 --> 00:00:05.250\nName the groups, not only the average!\n\n00:01:05.000 --> 00:01:07.125\nWho was asked?\n";
  const SRT = "1\r\n00:00:00,000 --> 00:00:02,500\r\nEquity work starts with\r\nwho is affected.\r\n\r\n2\r\n00:00:02,500 --> 00:00:05,250\r\nName the groups, not only the average!\r\n\r\n3\r\n00:01:05,000 --> 00:01:07,125\r\nWho was asked?\r\n";

  it("import as WebVTT and export as the same cues", () => {
    const { course } = withNarration();
    const imported = ok(apply(course, { do: "import-captions", slide: SLIDE, text: VTT }, options()));
    expect(imported.label).toBe("Imported 3 captions");
    const cues = captionsOf(imported.course).cues!;
    expect(writeVtt(cues)).toBe(VTT);
    expect(readVtt(writeVtt(cues))).toEqual(cues);
  });

  it("change SRT to WebVTT on the way in", () => {
    expect(srtToVtt(SRT)).toBe(VTT);
    const { course } = withNarration();
    const imported = ok(apply(course, { do: "import-captions", slide: SLIDE, text: SRT }, options()));
    expect(writeVtt(captionsOf(imported.course).cues!)).toBe(VTT);
    expect(refused(course, { do: "import-captions", slide: SLIDE, text: "Not captions at all" })).toMatch(/could not be read/);
  });
});

describe("cues", () => {
  it("are retimed, nudged by a tenth of a second and reworded, and the checked mark asks for a fresh listen", () => {
    const { course: start } = withNarration();
    let course = ok(apply(start, { do: "captions-from-script", slide: SLIDE }, options())).course;
    const checked = ok(apply(course, { do: "narration", slide: SLIDE, captionsChecked: true }, options()));
    expect(checked.label).toBe("Captions marked as checked against the recording");
    course = checked.course;
    const before: Cue = captionsOf(course).cues![1];
    const nudged = ok(apply(course, { do: "edit-cue", slide: SLIDE, index: 1, start: before.start + 0.1 }, options()));
    expect(nudged.label).toBe("Caption 2 changed");
    expect(captionsOf(nudged.course).cues![1].start).toBe(Math.round((before.start + 0.1) * 1000) / 1000);
    expect(narrationOf(nudged.course)!.captionsChecked).toBeUndefined();
    const reworded = ok(apply(nudged.course, { do: "edit-cue", slide: SLIDE, index: 0, text: "Equity work starts\nwith who is affected." }, options())).course;
    expect(captionsOf(reworded).cues![0].text).toBe("Equity work starts\nwith who is affected.");
    expect(refused(reworded, { do: "edit-cue", slide: SLIDE, index: 1, start: -0.2 })).toMatch(/0 seconds or later/);
    expect(refused(reworded, { do: "edit-cue", slide: SLIDE, index: 1, end: 0 })).toMatch(/ends after it starts/);
  });

  it("are copied before changing when another narration shares them", () => {
    const { course: start } = withNarration();
    const course = ok(apply(start, { do: "captions-from-script", slide: SLIDE }, options())).course;
    const shared = captionsOf(course).id;
    const other = structuredClone(course);
    findSlide(other, "slidesumm1")!.slide.narration = { script: SCRIPT, captions: shared };
    const changed = ok(apply(other, { do: "edit-cue", slide: SLIDE, index: 0, text: "Changed here only." }, options())).course;
    expect(captionsOf(changed).id).not.toBe(shared);
    expect(changed.media.find(item => item.id === shared)!.cues![0].text).not.toBe("Changed here only.");
  });
});

describe("timing objects to sentences", () => {
  it("lets an object appear at a sentence, gives the player each sentence's start, and keeps the count honest", () => {
    let { course } = withNarration();
    course = ok(apply(course, { do: "import-captions", slide: SLIDE, text: "WEBVTT\n\n00:00:00.000 --> 00:00:03.000\nEquity work starts with who is affected.\n\n00:00:03.000 --> 00:00:06.000\nName the groups, not only the average!\n\n00:00:06.000 --> 00:00:08.000\nWho was asked?\n\n00:00:08.000 --> 00:00:18.400\nThen list the voices still missing from the plan." }, options())).course;
    const timed = ok(apply(course, { do: "edit-object", slide: SLIDE, object: "c4hidden01", patch: { cue: 3 } }, options()));
    expect(timed.label).toBe("Hidden note: appears at changed");
    course = timed.course;
    expect(locate(findSlide(course, SLIDE)!.slide, "c4hidden01")!.object.cue).toBe(3);
    expect(refused(course, { do: "edit-object", slide: SLIDE, object: "c4hidden01", patch: { cue: 5 } })).toMatch(/narration has 4 sentences/);
    // A shorter script moves objects timed past its end to its last sentence, and says so; Undo brings them back.
    const shorter = ok(apply(course, { do: "narration", slide: SLIDE, script: "Only one sentence. And a second." }, options()));
    expect(shorter.label).toMatch(/It has 2 sentences, so 1 object timed later now appears at sentence 2/);
    expect(locate(findSlide(shorter.course, SLIDE)!.slide, "c4hidden01")!.object.cue).toBe(2);
    expect(locate(findSlide(course, SLIDE)!.slide, "c4hidden01")!.object.cue).toBe(3);

    const cues = captionsOf(course).cues!;
    const learner = learnerCourse(course, { src: item => item.src ?? "", cues: item => item.cues });
    const slide = learner.sections.flatMap(section => section.slides).find(entry => entry.id === SLIDE)!;
    expect(slide.narration!.starts).toEqual([0, 3, 6, 8]);
    expect(sentenceStarts(splitSentences(SCRIPT), cues, 18.4)).toEqual([0, 3, 6, 8]);

    const back = ok(apply(course, { do: "edit-object", slide: SLIDE, object: "c4hidden01", patch: { cue: null } }, options())).course;
    expect(locate(findSlide(back, SLIDE)!.slide, "c4hidden01")!.object.cue).toBeUndefined();
  });

  it("is removed with the narration, and so are actions that played it", () => {
    let { course } = withNarration();
    course = ok(apply(course, { do: "edit-object", slide: SLIDE, object: "c4hidden01", patch: { cue: 2 } }, options())).course;
    course = ok(apply(course, { do: "rules", slide: SLIDE, object: "c4deepbtn1", edit: { op: "add-action", rule: 0, branch: "then", action: { do: "play-narration" } } }, options())).course;
    const removed = ok(apply(course, { do: "remove-narration", slide: SLIDE }, options()));
    expect(removed.label).toBe("Removed the narration for the slide, and the timing of 1 object. Undo is available");
    const slide = findSlide(removed.course, SLIDE)!.slide;
    expect(slide.narration).toBeUndefined();
    expect(locate(slide, "c4hidden01")!.object.cue).toBeUndefined();
    expect(JSON.stringify(slide)).not.toContain("play-narration");
  });

  it("splits captions the same way the player times sentences", () => {
    const cues = captionsFromScript(SCRIPT, 20);
    const starts = sentenceStarts(splitSentences(SCRIPT), cues, 20);
    expect(starts[0]).toBe(0);
    for (let i = 1; i < starts.length; i++) {
      expect(starts[i]).toBeGreaterThan(starts[i - 1]);
      expect(cues.some(cue => cue.start === starts[i])).toBe(true);
    }
  });
});

describe("captions still to check", () => {
  it("lists every narration whose captions are not marked as checked, and drops it once checked", () => {
    let { course } = withNarration();
    const before = captionsToCheck(course);
    course = ok(apply(course, { do: "captions-from-script", slide: SLIDE }, options())).course;
    const n = course.sections.flatMap(section => section.slides).findIndex(entry => entry.id === SLIDE) + 1;
    const title = findSlide(course, SLIDE)!.slide.title;
    expect(captionsToCheck(course)).toEqual([...before, { slide: SLIDE, words: `Slide ${n}, “${title}”: the slide` }].sort((a, b) => order(course, a.slide) - order(course, b.slide)));
    course = ok(apply(course, { do: "narration", slide: SLIDE, captionsChecked: true }, options())).course;
    expect(captionsToCheck(course).filter(item => item.slide === SLIDE)).toEqual([]);
  });

  it("names a panel's narration by the panel", () => {
    let course = exampleCourse();
    const slide = course.sections.flatMap(section => section.slides).find(entry => entry.panels.length)!;
    const panel = slide.panels[0];
    course = ok(apply(course, { do: "narration", slide: slide.id, panel: panel.id, script: "A short note. It has two sentences." }, options())).course;
    course = ok(apply(course, { do: "captions-from-script", slide: slide.id, panel: panel.id }, options())).course;
    expect(captionsToCheck(course).find(item => item.panel === panel.id)?.words).toMatch(new RegExp(`: ${panel.name}$`));
  });
});
