// The data the player's page loads before brief-pages.ts and app.ts, each as a plain script that sets one property of window:
// course-data.js (COURSE), briefs.js (BRIEFS), readings.js (READINGS), topics.js (PILOT), all in
// public/equity-toolkit-player/, and public/equity-toolkit-additions/introductions.js (INTRODUCTIONS, BRIEF_STORIES,
// BRIEF_STORY_AUDIO). Those files are data, not code: course-data.js is written from data/courses/ by
// scripts/courses/build.ts, the others by scripts/toolkit/import-player.mjs and the recording export; tests/browser-typescript.test.ts checks each of them against these declarations.

/** The course's own format, lessons and blocks: one definition, lib/courses/schema.ts, for the data and the player. */
type Course = import("../../lib/courses/schema").Course & Partial<Pick<import("../../lib/courses/schema").ToolkitCourse, "full" | "scan" | "mapping">>;
type Lesson = import("../../lib/courses/schema").Lesson;
type Block = import("../../lib/courses/schema").Block;
type Recording = import("../../lib/courses/schema").Recording;
type Photo = import("../../lib/courses/schema").Photo;
type Picture = import("../../lib/courses/schema").Picture;
type Portrait = import("../../lib/courses/schema").Portrait;
type Question = import("../../lib/courses/schema").Question;

/** An answer a person can choose, in a lesson or in a brief's practice. */
interface Choice { text: string; feedback?: string; best?: boolean; correct?: boolean }

interface Brief {
  slug: string;
  title: string;
  name: string;
  face: number;
  words: string;
  action: string;
  alternative: string;
  reason: string;
  alt: string;
  questions: string[];
  gated: boolean;
}

interface Reading { heading: string; body: string }

interface Topic {
  name: string;
  description: string;
  title: string;
  intro: string;
  /** [heading, paragraph] */
  reading: [string, string][];
  references: number[];
  scene: string;
  situation: string;
  question: string;
  /** [answer, feedback] */
  answers: [string, string][];
  best: number;
  team: string;
  service: string;
  reflection: string;
  followup: string;
}

/** The longer African American brief ("Explore the brief"). */
interface Pilot { topics: Topic[]; sources: [string, string, string][]; guide: [string, string, string][]; example: string }

interface Introduction { seconds: number; transcript: string[] }

/** What a downloaded copy of a course tells the player (browser/course-copy/copy.ts). The application's page has none. */
interface CourseCopy {
  /** The application's address, for links from the course to its other pages. */
  site: string;
  /** Where the course itself is in the application, such as "/learn/equity-toolkit"; empty when it is not there. */
  home: string;
  /** True while a learning system keeps the record of what is finished. */
  recorded: boolean;
  /** Where one of the course's files is, given its address on the site. */
  file(address: string): string;
  load(): Partial<PlayerState>;
  save(state: PlayerState): void;
}

/**
 * Block backgrounds beside a course: for each lesson that uses them, one for every block ("white", "blue" or "navy").
 * The builder's preview and an exported copy give it (lib/courses/builder/look.ts); the application's page does not.
 */
interface CourseLook { backgrounds: Record<string, string[]> }

interface Window {
  COURSE: Course;
  COURSE_COPY?: CourseCopy;
  /** The public address of the application the course is for, where the page is neither the application nor a copy: Course Builder's preview. */
  COURSE_SITE?: string;
  COURSE_LOOK?: CourseLook;
  /** The application's cultural briefs; a downloaded copy of a course has none. */
  BRIEFS?: Brief[];
  READINGS: Record<string, Reading[]>;
  PILOT: Pilot;
  INTRODUCTIONS?: Record<string, Introduction>;
  BRIEF_STORIES?: Record<string, string[]>;
  BRIEF_STORY_AUDIO?: string[];
}

/** What a person has done with a brief, kept in the player's saved state. */
interface BriefProgress { stage: number; notes: Record<string, string>; time?: number; done?: boolean }

/** The player's saved state (localStorage "dhs-toolkit-player-v1"). */
interface PlayerState {
  lesson: number;
  /** From the earlier player, so a person who began there still sees "Resume course". */
  clip: Record<string, number>;
  positions: Record<string, number>;
  completed: Record<string, boolean>;
  answers: Record<string, string>;
  mode: string;
  brief: Record<string, BriefProgress>;
  speed: number;
  started?: boolean;
  sort?: string;
}

/** The player passes booleans and numbers to setAttribute (aria-pressed, aria-expanded); the DOM makes them strings. */
interface Element {
  setAttribute(qualifiedName: string, value: string | boolean | number): void;
}
