import "server-only";
import curriculumData from "@/data/clas-curriculum/curriculum.json";
import practiceData from "@/data/clas-curriculum/practice.json";
import cueData from "@/data/clas-curriculum/cues.json";
import { normalizePractice, type ClasCurriculum, type ClasModule, type LessonCues, type PracticeModule, type RecallQuestion } from "./curriculum";

/** The curriculum, its practice content and the prepared transcript cues, read once at build time. */
export const CLAS: ClasCurriculum = curriculumData as unknown as ClasCurriculum;
const PRACTICE = normalizePractice(practiceData);
const CUES = (cueData as unknown as { lessons: Record<string, LessonCues> }).lessons;

export function clasModule(id: string): { module: ClasModule; index: number } | null {
  const index = CLAS.modules.findIndex(module => module.id === id);
  return index < 0 ? null : { module: CLAS.modules[index], index };
}
export function practiceFor(id: string): PracticeModule | null {
  return PRACTICE.modules.find(module => module.id === id) ?? null;
}
/** Recall questions at the start of a lesson are the previous lesson's; Part 1 has none. */
export function recallFor(id: string): RecallQuestion[] {
  const index = CLAS.modules.findIndex(module => module.id === id);
  return index > 0 ? practiceFor(CLAS.modules[index - 1].id)?.recall ?? [] : [];
}
export function cuesFor(id: string): LessonCues {
  return CUES[id] ?? { video: [], walkthrough: [] };
}
export function jobAidIds(): string[] {
  return PRACTICE.modules.filter(module => module.jobAid).map(module => module.id);
}
