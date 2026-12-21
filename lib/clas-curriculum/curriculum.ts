/**
 * The CLAS curriculum (nine parts) and its practice content, moved from the original application on 2026-12-21
 * (lib/content/clas-curriculum.json, lib/content/clas-curriculum-practice.json, lib/content/clas-curriculum-practice.ts,
 * lib/learning/clas-notes.ts, lib/learning/clas-workbook.ts). Wording is kept as the original publishes it; the files
 * are data/clas-curriculum/*.json. Pure functions only, so pages and browser components share them.
 */
import type { Chapter, Cue } from "./vtt";

export type Section = { title: string; paragraphs: string[] };
export type LessonOption = { text: string; feedback: string; correct?: boolean };
export type Walkthrough = { audio: string; captions: string | null; transcript: string | null; chapters: Chapter[]; durationSeconds: number };
export type ClasModule = {
  id: string;
  title: string;
  standards: number[];
  deliverable: string;
  sections: Section[];
  practice: { id?: string; question: string; options: LessonOption[]; reflection: string; artifact?: string };
  example: { id?: string; title: string; situation: string; response: string; reason: string };
  video: string;
  captions: string;
  chapters: Chapter[];
  durationSeconds: number;
  walkthrough?: Walkthrough;
};
export type ClasStandard = { number: number; focus: string; lesson: string };
export type ClasCurriculum = { title: string; modules: ClasModule[]; standards: ClasStandard[] };

export type PracticeOption = { text: string; correct: boolean; feedback: string };
export type RecallQuestion = { id: string; question: string; options: PracticeOption[] };
export type Decision = { id: string; scenario: string; question: string; options: PracticeOption[] };
export type Ordering = { id: string; scenario: string; prompt: string; steps: string[]; correctOrder: number[]; feedback: string };
export type ChapterKeyPoints = { chapter: string; points: string[] };
export type CardDescription = { chapter: string; description: string };
export type JobAidSection = { heading: string; items: string[] };
export type JobAid = { title: string; useWhen: string; sections: JobAidSection[]; remember: string[]; askWho: string[] };
export type PracticeModule = {
  id: string; outcome: string; recall: RecallQuestion[]; decisions: Decision[]; ordering: Ordering | null;
  keyPoints: ChapterKeyPoints[]; cardDescriptions: CardDescription[]; jobAid: JobAid | null;
};
export type PracticeContent = { format: string; modules: PracticeModule[] };
/** Sentence-level cues of each lesson's video and discussion, read from their caption files (data/clas-curriculum/cues.json). */
export type LessonCues = { video: Cue[]; walkthrough: Cue[] };

export const BASE = "/learn/clas/curriculum";
export const STANDARDS_URL = "https://thinkculturalhealth.hhs.gov/clas/standards";

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.map(str).filter(Boolean) : []);

function options(raw: unknown): PracticeOption[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap(item => isRecord(item) && str(item.text) ? [{ text: str(item.text), correct: item.correct === true, feedback: str(item.feedback) }] : []);
}
function answerable(list: PracticeOption[]): boolean {
  return list.length >= 2 && list.some(option => option.correct);
}

/**
 * The practice file as the original normalized it: anything malformed is dropped rather than failing the page.
 * Recall questions get the ids `<part>-r<n>`.
 */
export function normalizePractice(raw: unknown): PracticeContent {
  if (!isRecord(raw) || !Array.isArray(raw.modules)) return { format: "clas-curriculum-practice-v1", modules: [] };
  const modules = raw.modules.flatMap((item): PracticeModule[] => {
    if (!isRecord(item) || !str(item.id)) return [];
    const id = str(item.id);
    const recall: RecallQuestion[] = [];
    for (const question of Array.isArray(item.recall) ? item.recall : []) {
      if (!isRecord(question) || !str(question.question)) continue;
      const list = options(question.options);
      if (answerable(list)) recall.push({ id: `${id}-r${recall.length + 1}`, question: str(question.question), options: list });
    }
    const decisions = (Array.isArray(item.decisions) ? item.decisions : []).flatMap((decision, n): Decision[] => {
      if (!isRecord(decision) || !str(decision.question)) return [];
      const list = options(decision.options);
      return answerable(list) ? [{ id: str(decision.id) || `${id}-d${n + 1}`, scenario: str(decision.scenario), question: str(decision.question), options: list }] : [];
    });
    let ordering: Ordering | null = null;
    if (isRecord(item.ordering)) {
      const steps = strings(item.ordering.steps);
      const order = Array.isArray(item.ordering.correctOrder) ? item.ordering.correctOrder.map(Number) : [];
      const permutation = steps.length >= 2 && order.length === steps.length && order.every(n => Number.isInteger(n) && n >= 0 && n < steps.length) && new Set(order).size === steps.length;
      if (permutation) ordering = { id: str(item.ordering.id) || `${id}-o1`, scenario: str(item.ordering.scenario), prompt: str(item.ordering.prompt) || "Put these in the order you would do them.", steps, correctOrder: order, feedback: str(item.ordering.feedback) };
    }
    const keyPoints = (Array.isArray(item.keyPoints) ? item.keyPoints : []).flatMap(point => isRecord(point) && str(point.chapter) && strings(point.points).length ? [{ chapter: str(point.chapter), points: strings(point.points) }] : []);
    const cardDescriptions = (Array.isArray(item.cardDescriptions) ? item.cardDescriptions : []).flatMap(card => isRecord(card) && str(card.chapter) && str(card.description) ? [{ chapter: str(card.chapter), description: str(card.description) }] : []);
    let jobAid: JobAid | null = null;
    if (isRecord(item.jobAid) && str(item.jobAid.title)) {
      const sections = (Array.isArray(item.jobAid.sections) ? item.jobAid.sections : []).flatMap(section => isRecord(section) && str(section.heading) && strings(section.items).length ? [{ heading: str(section.heading), items: strings(section.items) }] : []);
      jobAid = { title: str(item.jobAid.title), useWhen: str(item.jobAid.useWhen), sections, remember: strings(item.jobAid.remember), askWho: strings(item.jobAid.askWho) };
    }
    return [{ id, outcome: str(item.outcome), recall, decisions, ordering, keyPoints, cardDescriptions, jobAid }];
  });
  return { format: str(raw.format) || "clas-curriculum-practice-v1", modules };
}

/** Compares a learner's chosen step order with the suggested one, position by position. */
export function checkOrdering(chosen: number[], correctOrder: number[]): { complete: boolean; correct: boolean; matches: boolean[] } {
  const matches = chosen.map((step, position) => correctOrder[position] === step);
  const complete = chosen.length === correctOrder.length;
  return { complete, correct: complete && matches.every(Boolean), matches };
}

/** The lesson's own practice question with its options in a form the choice question takes; null when it cannot be scored. */
export function lessonQuestion(module: ClasModule): Decision | null {
  const list = (module.practice.options ?? []).map(option => ({ text: option.text.trim(), feedback: option.feedback.trim(), correct: option.correct === true }));
  if (list.length < 2 || list.some(option => !option.text || !option.feedback) || list.filter(option => option.correct).length !== 1) return null;
  return { id: `${module.id}-practice`, scenario: "", question: module.practice.question.trim(), options: list };
}

/** Plain-text version of a job aid for the .txt download. */
export function jobAidText(lessonTitle: string, aid: JobAid): string {
  const lines = [aid.title, lessonTitle, ""];
  if (aid.useWhen) lines.push(`Use when: ${aid.useWhen}`, "");
  for (const section of aid.sections) { lines.push(section.heading.toUpperCase()); section.items.forEach(item => lines.push(`- ${item}`)); lines.push(""); }
  if (aid.remember.length) { lines.push("REMEMBER"); aid.remember.forEach(item => lines.push(`- ${item}`)); lines.push(""); }
  if (aid.askWho.length) { lines.push("WHO TO ASK"); aid.askWho.forEach(item => lines.push(`- ${item}`)); lines.push(""); }
  lines.push("Use the current procedures applicable to your role and program when taking action.");
  return lines.join("\n");
}

/** The companion working-notes download offered on the overview and every lesson. */
export function workbookText(curriculum: ClasCurriculum): string {
  const standardIndex = curriculum.standards.map(standard => {
    const part = curriculum.modules.find(module => module.id === standard.lesson);
    return `Standard ${standard.number}: ${standard.focus}\n  Start with Part ${Number(standard.lesson)}${part ? `: ${part.title}` : ""}`;
  }).join("\n");
  const reflections = curriculum.modules.map(module => `Part ${Number(module.id)}: ${module.title}\n${module.practice.reflection}\n\nMy notes:\n\n\n`).join("\n");
  return `${curriculum.title}\n\nUse a non-sensitive example. Keep official records in approved systems. These notes are for your own use. You can pause and return whenever you choose.\n\nMY WORKING PLAN\n\nWork example and the experience I want to improve:\n\nRelevant CLAS standard or standards:\n\nChange I propose and why:\n\nWhat I can do within my role; what needs coordination or approval:\n\nHow I will listen to and involve people affected:\n\nLanguage assistance, accessibility or other communication needs to consider:\n\nEvidence I will use to understand the issue and check progress:\n\nHow a person can raise a concern and what happens next:\n\nA follow-up date and the next step:\n\n\nWHERE THE STANDARDS FIT\nUse this index to find a starting lesson. Read the original standards for their complete wording.\n\n${standardIndex}\n\n\nREFLECTIONS BY LESSON\n\n${reflections}\nVoluntary follow-up date:\nWhat changed?\nWhat evidence do I have?\nWhat remains?\n`;
}

export type PlanModule = { id: string; title: string; prompt: string };
export type PlanSection = PlanModule & { part: number; note: string };

/** One section per lesson, in order, with the lesson's reflection prompt as the heading. */
export function assemblePlan(modules: PlanModule[], notes: Record<string, string>): PlanSection[] {
  return modules.map((module, n) => ({ ...module, part: n + 1, note: (notes[module.id] ?? "").trim() }));
}

export function planText(title: string, sections: PlanSection[]): string {
  const body = sections.map(section => `Part ${section.part}: ${section.title}\n${section.prompt}\n\n${section.note || "(No note yet.)"}\n`).join("\n");
  return `${title}\n\nMY IMPROVEMENT PLAN\n\nAssembled from my working notes for the nine parts. These notes are for my own use; no names, case details or other private information belong here.\n\n${body}\nVoluntary follow-up date:\nWhat changed?\nWhat evidence do I have?\nWhat remains?\n`;
}

/** "about 6 minutes" for a video, as the original lesson list wrote it. */
export const minutes = (seconds: number) => Math.ceil(seconds / 60);
