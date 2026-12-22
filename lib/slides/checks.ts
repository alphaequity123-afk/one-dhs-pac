/**
 * What the owner still has to look at before a course is ready. Package c lists captions not yet checked against their
 * recording; the full check list (pictures, contrast, reading order and the rest) joins it in package d.
 */
import { WORDS } from "./builder-words";
import type { SlideCourse } from "./schema";

export type CaptionsToCheck = {
  slide: string;
  /** Set when the narration belongs to a panel. */
  panel?: string;
  /** Where, in words: "Slide 3, “Planning ahead”: the slide". */
  words: string;
};

/** Every narration with captions not yet marked "Captions checked against the recording", in course order. */
export function captionsToCheck(course: SlideCourse): CaptionsToCheck[] {
  const found: CaptionsToCheck[] = [];
  const slides = course.sections.flatMap(section => section.slides);
  slides.forEach((slide, n) => {
    const say = (where: string) => WORDS.narration.toCheckItem(n + 1, slide.title, where);
    if (slide.narration?.captions && !slide.narration.captionsChecked) found.push({ slide: slide.id, words: say(WORDS.narration.slide.toLowerCase()) });
    for (const panel of slide.panels) {
      if (panel.narration?.captions && !panel.narration.captionsChecked) found.push({ slide: slide.id, panel: panel.id, words: say(panel.name) });
    }
  });
  return found;
}
