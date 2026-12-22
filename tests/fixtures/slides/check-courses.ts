/**
 * Two slide courses for the checks (lib/slides/checks.ts): one with nothing to look at, and one with exactly one of
 * each kind of problem. Used by tests/slides-checks.test.ts and the browser check scripts/slides/check-publishing.mjs.
 * The words are example words only.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import type { SlideCourse, SlideObject } from "../../../lib/slides/schema.ts";

const TITLE_BAR = { x: 0, y: 0, w: 1280, h: 136 };
const title = (id: string): SlideObject => ({ kind: "title", id, name: "Title", role: "title", box: { ...TITLE_BAR } });
const words = (id: string, text: string, box = { x: 80, y: 184, w: 1120, h: 480 }, name = "Words"): SlideObject =>
  ({ kind: "text", id, name, role: "body", box, paragraphs: [{ style: "body", runs: [{ text }] }] });

/** A course with nothing for the checks to list. */
export function cleanCourse(): SlideCourse {
  return {
    id: "cleancourse", slug: "planning-a-meeting", title: "Planning a team meeting",
    summary: "Short points on planning a meeting, with the full words read aloud.",
    language: "en", look: "dhs-1", resume: "offer", nextNumber: 3, values: [], downloads: [],
    media: [
      { id: "mpicture01", kind: "picture", src: "/images/leading-others/guides/5.webp", type: "image/webp", bytes: 27614, width: 461, height: 820, alt: "A colleague explains something with open hands." },
      { id: "maudio0001", kind: "audio", src: "/audio/organizational-culture/c1.mp3", type: "audio/mpeg", bytes: 89613, seconds: 10.416 },
      { id: "mcaption01", kind: "captions", type: "text/vtt", bytes: 0, cues: [{ start: 0, end: 5, text: "Welcome. A meeting goes better\nwith a plan." }, { start: 5, end: 10.416, text: "This course shows how to make one." }] },
      { id: "mcaption02", kind: "captions", type: "text/vtt", bytes: 0, cues: [{ start: 0, end: 10.416, text: "Choose a time that works for the people\nwho most need to be there." }] },
    ],
    sections: [{
      id: "section01", title: "Planning",
      slides: [
        {
          id: "slideone01", number: 1, title: "Welcome", design: "title-and-text", background: "white",
          objects: [title("titleone01"), words("wordsone01", "A meeting goes better with a plan.")],
          panels: [],
          narration: { media: "maudio0001", script: "Welcome. A meeting goes better with a plan. This course shows how to make one.", captions: "mcaption01", captionsChecked: true },
        },
        {
          id: "slidetwo01", number: 2, title: "Choosing a time", design: "text-and-picture", background: "white",
          objects: [
            title("titletwo01"),
            words("wordstwo01", "Choose a time that works for the people who most need to be there.", { x: 80, y: 184, w: 544, h: 480 }),
            { kind: "picture", id: "picturetwo1", name: "Picture", role: "picture", media: "mpicture01", fit: "fit", box: { x: 672, y: 184, w: 528, h: 480 } },
          ],
          panels: [],
          narration: { media: "maudio0001", script: "Choose a time that works for the people who most need to be there.", captions: "mcaption02", captionsChecked: true },
        },
      ],
    }],
  };
}

/** Each kind of problem the checks know, once. The slide and object ids say which problem each one is. */
export function problemCourse(): SlideCourse {
  const course = cleanCourse();
  course.id = "problemcourse";
  course.slug = "a-course-to-check";
  course.title = "A course to check";
  course.nextNumber = 9;
  course.media.push(
    { id: "mnoalt0001", kind: "picture", src: "/images/welcome/opening-dsd.webp", type: "image/webp", bytes: 36784, width: 1496, height: 825 },
    // A video with neither a transcript nor captions: one "transcript" item and one "captions" item.
    { id: "mvideo0001", kind: "video", src: "/brief-video/agenda.mp4", type: "video/mp4", bytes: 245060, width: 1280, height: 720, seconds: 11.7 },
    { id: "mcaption03", kind: "captions", type: "text/vtt", bytes: 0, cues: [{ start: 0, end: 10.416, text: "Each part of a meeting has a purpose." }] },
    // Large enough that the packages pass 100 MB.
    { id: "mlargedoc1", kind: "document", src: "/downloads/leadership/one-dsd-leadership-styles-guide.docx", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", bytes: 150_000_000, title: "Planning sheet" },
  );
  course.downloads.push({ id: "download01", title: "Planning sheet", media: "mlargedoc1" });
  const slides = course.sections[0].slides;
  slides.push(
    {
      // A picture with no description; words over another picture (checked by eye); words on a navy shape (contrast).
      id: "slidepics01", number: 3, title: "Pictures and colours", design: "blank", background: "white",
      objects: [
        { kind: "picture", id: "picnoalt01", name: "Undescribed picture", media: "mnoalt0001", fit: "fill", box: { x: 40, y: 40, w: 560, h: 300 } },
        { kind: "picture", id: "picunder01", name: "Background picture", media: "mpicture01", fit: "fill", box: { x: 680, y: 40, w: 560, h: 300 } },
        words("wordsover1", "Words over a picture.", { x: 720, y: 120, w: 480, h: 120 }, "Words over the picture"),
        { kind: "shape", id: "navyshape1", name: "Navy band", shape: "rectangle", fill: "navy", box: { x: 40, y: 400, w: 1200, h: 280 } },
        words("wordsnavy1", "Words on navy.", { x: 80, y: 440, w: 1120, h: 200 }, "Words on the band"),
      ],
      panels: [],
    },
    {
      // A video with no transcript or captions; narration with captions not yet checked.
      id: "slidevideo1", number: 4, title: "A short video", design: "blank", background: "white",
      objects: [{ kind: "video", id: "videoone01", name: "Meeting video", media: "mvideo0001", box: { x: 160, y: 80, w: 960, h: 540 } }],
      panels: [],
      narration: { media: "maudio0001", script: "Each part of a meeting has a purpose.", captions: "mcaption03" },
    },
    {
      // The same title as slide 2; a panel no button opens; an object nothing shows; an address that is not https; a word the program avoids; two buttons with one label that go to different places.
      id: "slidetitle1", number: 5, title: "Choosing a time", design: "blank", background: "white",
      objects: [
        words("wordshttp1", "The agenda template is at http://example.com/agenda.", { x: 80, y: 40, w: 1120, h: 120 }, "Address"),
        words("wordsavoid", "Picture this scenario as you read.", { x: 80, y: 180, w: 1120, h: 120 }, "Avoided word"),
        { ...words("wordshide1", "Shown only when asked.", { x: 80, y: 320, w: 520, h: 100 }, "Hidden words"), startHidden: true },
        { kind: "button", id: "buttonmore1", name: "First more", label: "More", style: "secondary", box: { x: 80, y: 560, w: 280, h: 80 }, when: [{ then: [{ do: "go-to", slide: "slideone01" }] }] },
        { kind: "button", id: "buttonmore2", name: "Second more", label: "More", style: "secondary", box: { x: 400, y: 560, w: 280, h: 80 }, when: [{ then: [{ do: "go-to", slide: "slidetwo01" }] }] },
      ],
      panels: [{ id: "panelalone", name: "Unopened panel", kind: "panel", heading: "More about times", area: { x: 720, y: 440, w: 480, h: 240 }, objects: [] }],
    },
    {
      // Starter words, and a reading order far from the visual order.
      id: "slidestart1", number: 6, title: "Agenda", design: "title-and-text", background: "white",
      objects: [
        title("titlestart"),
        words("wordsstart", "The words for this slide.", { x: 80, y: 184, w: 1120, h: 120 }),
        words("wordsthird", "Third in the order seen.", { x: 80, y: 320, w: 1120, h: 120 }, "Third"),
        words("wordsfourth", "Fourth in the order seen.", { x: 80, y: 456, w: 1120, h: 120 }, "Fourth"),
      ],
      panels: [],
      readingOrder: ["wordsfourth", "wordsthird", "wordsstart", "titlestart"],
    },
    {
      // A recording still to add, so a timed object shows from the start; words that run past their box (measured, see
      // `PROBLEM_OVERFLOW`).
      id: "slidetoadd1", number: 7, title: "Before the meeting", design: "title-and-text", background: "white",
      objects: [
        title("titletoadd"),
        words("wordslong1", Array.from({ length: 30 }, () => "Send the agenda a few days ahead, so people can prepare.").join(" "), { x: 80, y: 184, w: 560, h: 96 }, "Long words"),
        { ...words("wordstimed", "Appears with the second sentence.", { x: 680, y: 184, w: 520, h: 100 }, "Timed words"), cue: 2 },
      ],
      panels: [],
      narration: { script: "Send the agenda a few days ahead, so people can prepare. Ask what they would add." },
    },
  );
  return course;
}

/** The object in problemCourse() whose words run past its box. */
export const PROBLEM_OVERFLOW = { slide: "slidetoadd1", object: "wordslong1" } as const;
