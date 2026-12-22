/**
 * Starting patterns: the blocks a new lesson can start with, and the lessons a new course can start with. Every word a
 * pattern brings is a starter word the checks list until the author replaces it, apart from words copied from the
 * course itself (its outcomes and sources). Practice in a pattern is for practice: a person can try it or move on, and
 * nothing is scored. See docs/COURSE-BUILDER-REFERENCE.md.
 */
import type { Block } from "@/lib/courses/schema";
import { apply, newCourse, STARTER, starterBlock, type Draft, type DraftCourse } from "./draft";

export type LessonPattern = "blank" | "opening" | "example" | "practice" | "work" | "closing";

export const LESSON_PATTERNS: { id: LessonPattern; name: string; about: string }[] = [
  { id: "blank", name: "Blank", about: "One text block to write in." },
  { id: "opening", name: "Opening", about: "Text, the lesson's outcomes as a numbered list, and a key message." },
  { id: "example", name: "Worked example", about: "A worked example with a question, and a note." },
  { id: "practice", name: "Practice", about: "Two questions with feedback and a sorting activity. A person can try them or move on; nothing is scored." },
  { id: "work", name: "Apply it at work", about: "Text, numbered steps and a download, with a link to the analysis tool when this course already links to it." },
  { id: "closing", name: "Closing", about: "The course outcomes as a numbered list, a key message, and sources and further reading from the course details." },
];

export const patternName = (pattern: LessonPattern) => LESSON_PATTERNS.find(item => item.id === pattern)!.name;

/** The heading of the closing lesson's list of sources. */
export const SOURCES_HEADING = "Sources and further reading";

/** The blocks a new lesson starts with, for this course. Files still to add get addresses of their own when the lesson is added. */
export function patternBlocks(pattern: LessonPattern, course: Pick<DraftCourse, "outcomes" | "sources" | "lessons">): Block[] {
  switch (pattern) {
    case "blank": return [starterBlock("text", "lesson")];
    case "opening": return [
      { kind: "text", paragraphs: [STARTER.opening] },
      { kind: "numbered", items: [STARTER.lessonOutcome, STARTER.lessonOutcome] },
      { kind: "statement", text: STARTER.statement },
    ];
    case "example": return [starterBlock("scenario", "lesson"), starterBlock("note", "lesson")];
    case "practice": return [starterBlock("check", "lesson"), starterBlock("check", "lesson"), starterBlock("sorting", "lesson")];
    case "work": {
      const blocks: Block[] = [
        { kind: "text", paragraphs: [STARTER.workText] },
        { kind: "numbered", items: [STARTER.step, STARTER.step, STARTER.step] },
        starterBlock("downloads", "lesson"),
      ];
      // The link to the analysis tool, only in a course that already links to it: to the same tool, at its first step.
      const tool = course.lessons.flatMap(lesson => lesson.blocks).map(entry => entry.block).find(block => block.kind === "useAtWork");
      if (tool?.kind === "useAtWork") blocks.push({ kind: "useAtWork", tool: tool.tool, step: STARTER.useStep, href: tool.href, toolStep: 1, text: STARTER.useText });
      return blocks;
    }
    case "closing": {
      const outcomes = course.outcomes.length ? [...course.outcomes] : [STARTER.outcome];
      const sources = course.sources.map(source => `${source.title}: ${source.note}`);
      return [
        { kind: "numbered", items: outcomes },
        { kind: "statement", text: STARTER.statement },
        { kind: "text", heading: SOURCES_HEADING, paragraphs: sources.length ? sources : [STARTER.sourceNote] },
      ];
    }
    default: return pattern satisfies never;
  }
}

export type CoursePattern = "short" | "practice";

export const COURSE_PATTERNS: { id: CoursePattern; name: string; about: string; lessons: { title: string; pattern: LessonPattern }[] }[] = [
  {
    id: "short", name: "Short course: three lessons", about: "An opening lesson, one lesson to write in, and a closing lesson.",
    lessons: [{ title: "Opening", pattern: "opening" }, { title: "Lesson 2", pattern: "blank" }, { title: "Closing", pattern: "closing" }],
  },
  {
    id: "practice", name: "Practice course: Opening, Worked example, Practice, Apply it at work, Closing", about: "Five lessons, each from its own lesson pattern. The practice in it is for trying out, never scored.",
    lessons: [
      { title: "Opening", pattern: "opening" }, { title: "Worked example", pattern: "example" }, { title: "Practice", pattern: "practice" },
      { title: "Apply it at work", pattern: "work" }, { title: "Closing", pattern: "closing" },
    ],
  },
];

/** A new course that starts from a pattern of lessons. */
export function patternCourse(title: string, pattern: CoursePattern): Draft {
  const plan = COURSE_PATTERNS.find(item => item.id === pattern)!;
  let draft = newCourse(title);
  const first = draft.course.lessons[0].id;
  for (const lesson of plan.lessons) {
    const result = apply(draft, { type: "addLesson", title: lesson.title, blocks: patternBlocks(lesson.pattern, draft.course) });
    if (result.refused) throw new Error(result.refused);
    draft = result.draft;
  }
  const result = apply(draft, { type: "deleteLesson", lesson: first });
  if (result.refused) throw new Error(result.refused);
  return result.draft;
}
