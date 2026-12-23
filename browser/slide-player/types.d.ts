// What the slide player's scripts share. The page loads, as plain scripts in this order: slide-player/course-data.js
// (window.SLIDE_COURSE, written by scripts/slides/page.ts), course-copy/scorm.js (SCORM packages only), then
// wording.js, engine.js, saving.js, media.js and app.js from this folder. See docs/SLIDE-FORMAT.md.

/** The course as the player is given it: one definition, lib/slides/, for the data, the editor and the player. */
type LearnerCourse = import("../../lib/slides/learner.ts").LearnerCourse;
type LearnerSection = import("../../lib/slides/learner.ts").LearnerSection;
type LearnerSlide = import("../../lib/slides/learner.ts").LearnerSlide;
type LearnerPanel = import("../../lib/slides/learner.ts").LearnerPanel;
type LearnerNarration = import("../../lib/slides/learner.ts").LearnerNarration;
type LearnerMedia = import("../../lib/slides/learner.ts").LearnerMedia;
type SlideObject = import("../../lib/slides/schema.ts").SlideObject;
type Paragraph = import("../../lib/slides/schema.ts").Paragraph;
type Run = import("../../lib/slides/schema.ts").Run;
type ActionRule = import("../../lib/slides/schema.ts").ActionRule;
type SlideAction = import("../../lib/slides/schema.ts").Action;
type Condition = import("../../lib/slides/schema.ts").Condition;
type ConditionTest = import("../../lib/slides/schema.ts").Test;
type CourseValue = import("../../lib/slides/schema.ts").Value;
type ObjectLook = import("../../lib/slides/schema.ts").Look;
type PracticeQuestion = import("../../lib/slides/schema.ts").Question;
type Cue = import("../../lib/slides/schema.ts").Cue;

type ValueData = boolean | number | string;

/** How the player shows a slide: on the 16:9 stage, or as one column of text. */
type SlideViewName = "slide" | "reading";

/** What the learner has chosen in Settings. Kept in this browser only. */
interface PlayerSettings {
  textSize: 100 | 125 | 150 | 200;
  /** "auto": reading view when the screen is narrow, the text is larger or the words do not fit; "on": always. */
  reading: "auto" | "on";
  narrateEach: boolean;
  captions: boolean;
  captionSize: "normal" | "large" | "larger";
  reduceMotion: boolean;
}

/** Options for drawing one slide (SlidePlayer.drawSlide), as the player and the editor's canvas do. */
interface DrawOptions {
  /** The course the slide is in. Default: window.SLIDE_COURSE. */
  course?: LearnerCourse;
  view?: SlideViewName;
  /** Values, shown objects and looks. Default: a new visit. */
  visit?: Visit;
  /** Where the slide is, for the built-in values. */
  place?: Place;
  /** Buttons and cards that show "Viewed". */
  marks?: ReadonlySet<string>;
  /** Where a site address ("/learn") opens: the site's own address, or '' inside the site. */
  site?: string;
  /** The editor's canvas: drawn, never used. */
  inert?: boolean;
}

interface SlidePlayerApi {
  drawSlide(container: HTMLElement, slide: LearnerSlide, options?: DrawOptions): HTMLElement;
  newVisit(course: LearnerCourse): Visit;
}

interface Window {
  SLIDE_COURSE: LearnerCourse;
  SlidePlayer: SlidePlayerApi;
}
