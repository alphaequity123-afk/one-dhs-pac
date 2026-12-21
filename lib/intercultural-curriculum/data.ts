import "server-only";
import curriculumData from "@/data/intercultural-curriculum/curriculum.json";
import transcriptData from "@/data/intercultural-curriculum/transcripts.json";
import mediaData from "@/data/intercultural-curriculum/media.json";
import linkData from "@/data/intercultural-curriculum/links.json";
import { validLessonMedia, type CommunityLink, type InterculturalCurriculum, type LessonMedia, type ResourceLink, type TranscriptSection } from "./curriculum";

export const INTERCULTURAL = curriculumData as InterculturalCurriculum;
const TRANSCRIPTS = transcriptData as Record<string, TranscriptSection[]>;
const MEDIA = mediaData as { status: string; lessons: LessonMedia[] };
const LINKS = linkData as unknown as { communities: CommunityLink[]; resources: Record<string, ResourceLink[]> };

export function interculturalModule(id: string) {
  const index = INTERCULTURAL.modules.findIndex(module => module.id === id);
  return index < 0 ? null : { module: INTERCULTURAL.modules[index], index };
}
/** The lesson's released video, or undefined when the release check did not pass (then no player is shown). */
export function lessonMedia(id: string): LessonMedia | undefined {
  if (MEDIA.status !== "seven-current-media-proofs-passed") return undefined;
  const media = MEDIA.lessons.find(item => item.id === id);
  return validLessonMedia(id, media) ? media : undefined;
}
export function transcriptFor(id: string): TranscriptSection[] {
  return TRANSCRIPTS[id] ?? [];
}
/** Every community brief on the overview; only the lesson's own on a lesson page. */
export function communitiesFor(lessonId?: string): CommunityLink[] {
  return lessonId ? LINKS.communities.filter(item => item.lesson === Number(lessonId)) : LINKS.communities;
}
export function resourcesFor(lessonId: string): ResourceLink[] {
  return LINKS.resources[lessonId] ?? [];
}
