/**
 * Course data moved from the original One DSD app (zone retirement phase 2 part B). Written by
 * scripts/zone/export-courses.mjs into data/courses/; lesson markup is already sanitized there.
 */

export type CourseBlock =
  | { type: "image"; src: string; alt: string; caption?: string; withheld?: true }
  | { type: "text"; heading?: string; body: string }
  | { type: "statement"; body: string }
  | { type: "quote"; text: string; cite?: string }
  | { type: "list"; heading?: string; ordered?: boolean; items: string[] }
  | { type: "leaderMove"; heading?: string; control: string; failure: string; next: string }
  | { type: "artifact"; kind: string; label: string; title: string; summary: string; fields: { label: string; value: string }[]; action: string }
  | { type: "flashcards"; heading?: string; cards: { front: string; back: string }[] }
  | { type: "accordion"; heading?: string; items: { title: string; body: string }[] }
  | { type: "tabs"; heading?: string; tabs: { label: string; body: string }[] }
  | { type: "timeline"; heading?: string; events: { year: string; title: string; body: string }[] }
  | { type: "knowledgeCheck"; id: string; question: string; options: { text: string; correct: boolean }[]; feedbackCorrect: string; feedbackIncorrect: string }
  | { type: "sorting"; id: string; heading?: string; categories: string[]; items: { text: string; category: string }[] };

export type CourseLesson = {
  id: string;
  number: number;
  title: string;
  summary: string;
  minutes: number;
  objectives: string[];
  blocks: CourseBlock[];
  learning?: { objective: string; takeaways: string[]; evidence: string; appliedNextStep: string };
  scenario?: { context: string; prompt: string; options: { label: string; response: string; recommended?: boolean }[] };
  transfer?: { prompt: string; options: string[] };
};

export type PackCourse = {
  id: string;
  title: string;
  seriesLabel: string;
  summary: string;
  duration: string;
  cover: { src: string; alt: string };
  intro?: { audio?: string; transcript?: string; seconds?: number; podcast: boolean };
  introduction?: { href: string; label: string };
  learning?: { objectives: string[]; evidence: string[]; appliedNextStep: string };
  scope?: string;
  fromDsd?: true;
  lessons: CourseLesson[];
  jobAid: { title: string; subtitle: string; quote?: string; use?: { purpose: string; remember: string[]; doNext: string }; sections: { heading: string; items: string[] }[] };
  sources: { title: string; note: string; href?: string }[];
};

export type RiseImage = { src: string; alt: string };
export type RiseLine = { cast: number; role: string; text: string; audio?: string };
export type RiseBlock =
  | { kind: "audio"; title: string; src: string; seconds?: number; transcript?: string }
  | { kind: "text"; heading?: string; paragraphs: string[] }
  | { kind: "twoColumn"; columns: { heading: string; text: string }[] }
  | { kind: "image"; image: RiseImage; caption?: string }
  | { kind: "statement"; text: string }
  | { kind: "note"; lead: string; text: string }
  | { kind: "accordion"; heading: string; intro?: string; items: { title: string; body: string }[] }
  | { kind: "tabs"; heading: string; intro?: string; items: { label: string; body: string }[] }
  | { kind: "flashcards"; heading: string; intro?: string; cards: { front: string; back: string }[] }
  | { kind: "process"; title: string; intro: string; steps: { title: string; body: string }[] }
  | { kind: "sorting"; heading: string; intro: string; categories: string[]; items: { text: string; category: number }[]; done: string }
  | { kind: "scenario"; image?: RiseImage; character?: RiseImage & { role: string }; title: string; setup: string; lines?: RiseLine[]; question: string; options: { text: string; feedback: string; best?: boolean }[] }
  | { kind: "useAtWork"; tool: string; step?: string; href: string; text: string; also?: { label: string; href: string }[] }
  | { kind: "check"; question: string; options: { text: string; correct?: boolean }[]; right: string; wrong: string }
  | { kind: "numbered"; heading: string; items: string[] }
  | { kind: "quote"; text: string; who: string }
  | { kind: "continue" };
export type RiseLesson = {
  id: string;
  title: string;
  minutes: number;
  blocks: RiseBlock[];
  narration?: { src?: string; seconds?: number; script: string };
  video?: { src: string; captions: string; poster: string; seconds: number; transcript: string[] };
};
export type RiseCourse = {
  id: string;
  title: string;
  eyebrow: string;
  summary: string;
  description: string[];
  cover: RiseImage;
  introVideo?: { src: string; captions?: string; poster?: string; seconds?: number };
  outcomes: string[];
  presentation?: "video";
  fromDsd?: true;
  sections: { title: string; lessons: RiseLesson[] }[];
  sources: { title: string; href: string; note: string }[];
};

export type CourseIndexEntry = { id: string; kind: "pack" | "rise"; status: "redirect" | "ported" | "tribal-referral" | "retired-workshop"; lessons: string[] };
export type CourseRedirect = { slug: string; lessons: Record<string, string> };
