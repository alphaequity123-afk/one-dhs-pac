// The data the player's page loads before app.ts, each as a plain script that sets one property of window:
// course-data.js (COURSE), briefs.js (BRIEFS), readings.js (READINGS), topics.js (PILOT), all in
// public/equity-toolkit-player/, and public/equity-toolkit-additions/introductions.js (INTRODUCTIONS, BRIEF_STORIES,
// BRIEF_STORY_AUDIO). Those files are data written by scripts/toolkit/import-player.mjs and the recording export, not
// code; tests/browser-typescript.test.ts checks each of them against these declarations.

interface Picture { src: string; alt: string }

/** Fields any block may carry; each kind below names the ones it uses. */
interface BlockCommon { heading?: string; title?: string; intro?: string }
/** A tab, a process step or an accordion item. */
interface Panel { label?: string; title?: string; body: string }
interface Choice { text: string; feedback?: string; best?: boolean; correct?: boolean }

type Block = BlockCommon & (
  | { kind: "text"; paragraphs: string[] }
  | { kind: "image"; image: Picture }
  | { kind: "statement"; text: string }
  | { kind: "note"; lead: string; text: string }
  | { kind: "numbered"; items: string[] }
  | { kind: "accordion"; items: Panel[] }
  | { kind: "tabs"; items: Panel[]; steps?: undefined }
  | { kind: "process"; steps: Panel[]; items?: undefined }
  | { kind: "flashcards"; cards: { front: string; back: string }[] }
  | { kind: "twoColumn"; columns: { heading: string; text: string }[] }
  | { kind: "scenario"; image?: Picture; character?: Picture & { role: string }; setup: string; lines?: { cast: number; role: string; text: string }[]; question: string; options: Choice[] }
  | { kind: "check"; question: string; options: Choice[]; right: string; wrong: string }
  | { kind: "sorting"; categories: string[]; items: { text: string; category: number }[]; done: string }
  | { kind: "quote"; text: string; who: string }
  | { kind: "continue" }
  | { kind: "useAtWork"; tool: string; step: string; href: string; text: string; also?: { label: string; href: string }[] }
);

interface Clip { id: string; title: string; role: string; src: string; transcript: string; seconds: number }

interface Lesson { id: string; title: string; minutes: number; section: string; blocks: Block[]; clips: Clip[] }

interface SourceRef { sourceId: string; locator: string; startLine?: number; endLine?: number }
interface Question { id: string; prompt: string; help: string; sourceRefs: SourceRef[] }
interface Stage { id: string; title: string; description: string; questions: Question[] }
/** One worksheet: the full analysis or the adapted scan. */
interface Instrument { id: string; title: string; version: string; authorityNote: string; preparationIntro: string; preparation: Question[]; stages: Stage[] }

interface Course {
  title: string;
  summary: string;
  description: string[];
  outcomes: string[];
  sources: { title: string; href: string; note: string }[];
  sections: string[];
  lessons: Lesson[];
  full: Instrument;
  scan: Instrument;
  /** For each of the six steps, the number of the lesson it belongs to. */
  mapping: number[];
}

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

interface Introduction { title: string; seconds: number; transcript: string[]; audio: string }

interface Window {
  COURSE: Course;
  BRIEFS: Brief[];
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
