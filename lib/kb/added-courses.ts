/**
 * Courses written after the One DSD export. Each one is a JSON file in data/kb/source/added-courses, taken word for word
 * from its approved script. The import (scripts/kb/build-import.ts) adds them as a course with one lesson per part, and
 * the resource page uses the same file to show key points, the transcript and sources.
 * To add a course: add its JSON file and one import line below.
 */
import { z } from "zod";
import assertiveCommunication from "../../data/kb/source/added-courses/assertive-communication.json" with { type: "json" };
import interculturalBelonging from "../../data/kb/source/added-courses/intercultural-communication-conflict-and-belonging.json" with { type: "json" };

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]*$/);
const learningLink = z.object({ title: z.string().min(1), href: z.string().regex(/^(\/r\/[a-z0-9-]+|https:\/\/[^\s]+)$/), note: z.string().min(1) }).strict();
const teaching = z.object({
  portrait: z.enum(["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8"]),
  points: z.array(z.string().min(1)).min(1).max(4),
  ask: z.array(z.string().min(1)).min(1),
  actions: z.array(z.string().min(1)).min(1),
  sources: z.array(learningLink).min(1),
  practice: z.object({ situation: z.string().min(1), question: z.string().min(1), feedback: z.string().min(1) }).strict().optional(),
}).strict();
export const AddedCourseSchema = z.object({
  slug,
  title: z.string().min(1),
  summary: z.string().min(1),
  level: z.enum(["foundational", "intermediate", "advanced"]),
  outcome_area_id: z.string().min(1),
  audience: z.array(z.string()),
  parts: z.array(z.object({
    number: z.number().int().positive(),
    slug,
    title: z.string().min(1),
    duration_minutes: z.number().positive(),
    summary: z.string().min(1),
    key_points: z.array(z.string().min(1)).min(1),
    objectives: z.array(z.string().min(1)).optional(),
    related: z.array(learningLink).optional(),
    sections: z.array(z.object({ heading: z.string().min(1), paragraphs: z.array(z.string().min(1)).min(1), teaching: teaching.optional() }).strict()).min(1),
  }).strict()).min(1),
  sources: z.array(z.string().min(1)),
}).strict();
export type AddedCourse = z.infer<typeof AddedCourseSchema>;
export type AddedPart = AddedCourse["parts"][number];

export const ADDED_COURSES: AddedCourse[] = [assertiveCommunication, interculturalBelonging].map(c => AddedCourseSchema.parse(c));

/** The added course a slug belongs to, and the part when the slug is one of its lessons. */
export function findAddedCourse(slugToFind: string): { course: AddedCourse; part: AddedPart | null } | null {
  for (const course of ADDED_COURSES) {
    if (course.slug === slugToFind) return { course, part: null };
    const part = course.parts.find(p => p.slug === slugToFind);
    if (part) return { course, part };
  }
  return null;
}

/** The transcript of one part as plain text: each chapter heading, then its paragraphs. */
export function partTranscript(part: AddedPart): string {
  return part.sections.map(s => [s.heading, ...s.paragraphs,
    ...(s.teaching ? ["Questions to ask", ...s.teaching.ask, "Actions to take", ...s.teaching.actions,
      ...(s.teaching.practice ? ["Practice situation", s.teaching.practice.situation, s.teaching.practice.question, "Practice feedback", s.teaching.practice.feedback] : []),
      "Sources and further learning", ...s.teaching.sources.map(source => `${source.title}: ${source.note} (${source.href})`)] : []),
  ].join("\n\n")).join("\n\n");
}
