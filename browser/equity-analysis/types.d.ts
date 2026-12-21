// Shapes shared by the community stories scripts (served at /learn/community-stories from public/equity-analysis/).
// The page loads its data first, each as a plain script that sets one property of window: course-data.js (COURSE),
// briefs.js (BRIEFS), readings.js (READINGS) and topics.js (PILOT). Those files are data, not code;
// tsconfig.json checks them against these declarations as they are. stories.ts sets DSD_STORIES.

interface Picture { src: string; alt: string }

/** Fields any lesson block may carry; each kind below names the ones it uses. */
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
  | { kind: "scenario"; setup: string; question: string; options: Choice[] }
  | { kind: "check"; question: string; options: Choice[]; right: string; wrong: string }
  | { kind: "sorting"; categories: string[]; items: { text: string; category: number }[]; done: string }
  | { kind: "quote"; text: string; who: string }
  | { kind: "continue" }
  | { kind: "useAtWork"; tool: string; step: string; href: string; text: string; also?: { label: string; href: string }[] }
);

interface Clip { id: string; title: string; src: string; transcript: string; seconds: number }

interface Lesson { id: string; title: string; minutes: number; section: string; blocks: Block[]; clips: Clip[] }

interface SourceRef { sourceId: string; locator: string; startLine?: number; endLine?: number }
interface Question { id: string; prompt: string; help: string; sourceRefs: SourceRef[] }
interface Stage { id: string; title: string; description: string; questions: Question[] }
/** One worksheet: the full analysis or the adapted scan. */
interface Instrument { id: string; title: string; version: string; authorityNote: string; preparationIntro: string; preparation: Question[]; stages: Stage[] }

type Mode = "scan" | "full";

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

/** The fictional person and conversation at the top of each brief (stories.ts). */
interface Story { title: string; scene: string; words: string; turn: string; check: string; lens: string; name: string; area: string }

interface Window {
  COURSE: Course;
  BRIEFS: Brief[];
  READINGS: Record<string, Reading[]>;
  PILOT: Pilot;
  DSD_STORIES: Record<string, Story>;
  /** Recorded readings of a story, by brief; none are published at present. */
  DSD_RECORDINGS?: Record<string, string>;
}

/** Read-aloud controls (reader.ts). They draw nothing at present: Kelly reads only the e-learning trainings. */
declare var kellyControls: (text: string, label?: string, src?: string) => string;
declare var stopKelly: () => void;

/** A practice case from paths.ts. */
interface PracticeCase {
  id: string; name: string; area: string; policy: string; pic: number; terms: string; title: string;
  decision: string; story: string; norm: string; ask: string;
  a: string; fa: string; b: string; fb: string; turn: string; c: string; fc: string; d: string; fd: string;
  people: string; data: string; change: string; measure: string; gain: string;
  /** Only the 17 work areas are numbered, grouped and given keywords. */
  num?: undefined; group?: undefined; keywords?: undefined;
}

/** One of the 17 work areas of the DHS Equity Policy, as written in paths.ts. */
interface ImpactSource {
  id: string; name: string; terms: string[]; decision: string; story: string; norm: string;
  a: string; b: string; fa: string; fb: string; turn: string; c: string; d: string; fc: string; fd: string;
  people: string; ask: string; data: string; voice: string; change: string; owner: string; measure: string; report: string;
  staff: string; ally: string; leader: string; source: string; url: string; evidence: string;
}

/** A work area once purpose.ts has numbered, grouped and connected it (before any page is drawn). */
interface Impact extends ImpactSource {
  num: number; group: number; also: string[]; related: string; area: string; title: string; policy: string; keywords: string[];
}

type PathEntry = PracticeCase | Impact;

/** A saved review (one decision worked through the six steps). */
interface Review {
  id: string;
  title: string;
  mode: Mode;
  sample: number;
  second: string;
  trace: boolean;
  path: string;
  context: string;
  step: number;
  updated: number;
  answers: Record<string, string>;
  checked: boolean;
  outcome: string;
}

/** What a person has done with a brief. */
interface BriefProgress { stage: number; notes: Record<string, string>; time?: number; done?: boolean }

/** The workspace saved in this browser (localStorage "dhs-review-workspace:v1") and in backups. */
interface Workspace {
  schema: number;
  lesson: number;
  started: boolean;
  quiz: Record<string, number>;
  clip: Record<string, number>;
  positions: Record<string, number>;
  completed: Record<string, boolean>;
  brief: Record<string, BriefProgress>;
  speed: number;
  sort: string;
  reviews: Review[];
  current: string;
  idea: string;
}

/** The scripts pass booleans and numbers to setAttribute (aria-pressed, aria-expanded); the DOM makes them strings. */
interface Element {
  setAttribute(qualifiedName: string, value: string | boolean | number): void;
}

/** One worksheet prompt: [field id, label, input type, help]. */
type Prompt = [id: string, label: string, type?: string, help?: string];

/** One of a story's three decisions: [heading, question, [choice, feedback, best?][]]. */
type Round = [heading: string, question: string, choices: [text: string, reason: string, best?: boolean][]];

type Role = "staff" | "ally" | "leader";

/** Where a person is in one work area's practice levels (kept for the open page only). */
interface CaseMemory { level: number; role: string; answers: string[]; claim?: string }

/** The three questions of the renewal story. */
type RenewalQuestion = "trial" | "repair" | "decide";

/** One read-aloud narration in progress (reader.ts): the control that started it and what it holds open. */
interface Narration {
  button: HTMLButtonElement; label: string | null; status: HTMLElement; stop: HTMLButtonElement;
  controller: AbortController; observer: MutationObserver; context?: AudioContext; playing?: number; paused?: boolean;
}
