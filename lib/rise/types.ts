/**
 * Rise-style courses for the catalog (owner direction 2026-12-20: "courses are to follow the Articulate
 * Rise 360 like formatting"). A course is a cover plus lessons; a lesson is a stack of blocks; a "continue"
 * block holds back what follows until it is pressed. Progress stays in the learner's own browser; checks
 * give feedback and keep no score.
 *
 * These types extend the block kinds of the original application's Rise renderer
 * (lib/content/courses/rise/types.ts there) with the kinds its course packs need. This file and
 * from-pack.ts, html.ts, text.ts, progress.ts and classify.ts use no React and no Next, so the original
 * application can take them unchanged.
 *
 * Wording: every string is copied from the course pack. A string may hold authored inline or block HTML
 * (the packs use p, strong, em, a, ul, ol, li, h3, h4, br and blockquote); the renderer shows it through
 * html.ts, which keeps only an allow-list of elements.
 */
export type RiseImage = { src: string; alt: string };

export type RiseBlock =
  /** Authored text: an optional heading and a body of authored HTML. */
  | { kind: "html"; heading?: string; html: string }
  | { kind: "image"; image: RiseImage; caption?: string; withheld?: true }
  | { kind: "statement"; text: string }
  | { kind: "quote"; text: string; who: string }
  | { kind: "numbered"; heading: string; items: string[] }
  /** An unordered list. `role` says where it came from; `intro` is the pack's own prompt, when it has one. */
  | { kind: "list"; heading: string; items: string[]; intro?: string; role?: "objectives" | "keyPoints" | "reflection" | "practice" }
  | { kind: "accordion"; heading: string; items: { title: string; body: string }[] }
  | { kind: "tabs"; heading: string; items: { label: string; body: string }[] }
  | { kind: "flashcards"; heading: string; cards: { front: string; back: string }[] }
  | { kind: "timeline"; heading: string; events: { year: string; title: string; body: string }[] }
  /** One marked answer. `right` and `wrong` are the pack's feedback for the marked answer and for any other. */
  | { kind: "check"; heading: string; question: string; options: { text: string; correct?: boolean }[]; right: string; wrong: string }
  /** A check whose pack marks no answer: shown as a question to think about, never judged. */
  | { kind: "reflection"; heading: string; question: string; options: string[]; notes: string[] }
  | { kind: "sorting"; heading: string; intro: string; categories: string[]; items: { text: string; category: number }[]; done: string }
  | { kind: "leaderMove"; heading: string; parts: { label: string; text: string }[] }
  | { kind: "artifact"; artifact: string; label: string; title: string; summary: string; fields: { label: string; value: string }[]; action: string }
  | { kind: "scenario"; title: string; setup: string; question: string; options: { text: string; feedback: string; best?: boolean }[] }
  | { kind: "continue" };

export type RiseBlockKind = RiseBlock["kind"];
export type RiseLesson = { id: string; title: string; summary: string; minutes: number; blocks: RiseBlock[] };
export type RiseSection = { title: string; lessons: RiseLesson[] };
export type RiseSource = { title: string; href: string; note: string };
export type RiseCourse = {
  id: string;
  title: string;
  eyebrow: string;
  summary: string;
  description: string[];
  cover: RiseImage;
  outcomes: string[];
  sections: RiseSection[];
  sources: RiseSource[];
};

/** The course pack as the original application defines it (lib/content/courses/source-types.ts there). */
export type PackBlock =
  | { type: "image"; src: string; alt: string; caption?: string; withheld?: true }
  | { type: "text"; heading?: string; body: string }
  | { type: "list"; heading?: string; ordered?: boolean; items: string[] }
  | { type: "statement"; body: string }
  | { type: "quote"; text: string; cite?: string }
  | { type: "leaderMove"; heading?: string; control: string; failure: string; next: string }
  | { type: "artifact"; kind: string; label: string; title: string; summary: string; fields: { label: string; value: string }[]; action: string }
  | { type: "flashcards"; heading?: string; cards: { front: string; back: string }[] }
  | { type: "accordion"; heading?: string; items: { title: string; body: string }[] }
  | { type: "tabs"; heading?: string; tabs: { label: string; body: string }[] }
  | { type: "timeline"; heading?: string; events: { year: string; title: string; body: string }[] }
  | { type: "knowledgeCheck"; id: string; question: string; options: { text: string; correct: boolean }[]; feedbackCorrect: string; feedbackIncorrect: string }
  | { type: "sorting"; id: string; heading?: string; categories: string[]; items: { text: string; category: string }[] };

export type PackLesson = {
  id: string; number?: number; title: string; summary: string; minutes: number; blocks: PackBlock[];
  learning?: { objective?: string; objectives?: string[]; takeaways?: string[]; evidence?: string; appliedNextStep?: string };
  scenario?: { context: string; prompt: string; options: { label: string; response: string; recommended?: boolean }[] };
  transfer?: { prompt: string; options: string[] };
};
export type CoursePack = {
  course: {
    id: string; title: string; subtitle: string; scope: string; seriesLabel?: string; coverImage: string; coverAlt: string;
    learning?: { objectives?: string[] }; lessons: PackLesson[];
  };
  sources: RiseSource[];
};

export function riseLessons(course: RiseCourse): RiseLesson[] {
  return course.sections.flatMap(section => section.lessons);
}
