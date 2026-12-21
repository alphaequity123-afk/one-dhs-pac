/**
 * Intercultural understanding in everyday work (seven parts), moved from the original application on 2026-12-21
 * (lib/content/intercultural-curriculum.json, intercultural-transcripts.json, intercultural-verified-media.json and
 * the community and resource lists its pages showed). Wording is kept as the original publishes it; the files are
 * data/intercultural-curriculum/*.json.
 */
export type InterculturalModule = {
  id: string;
  title: string;
  sections: { title: string; paragraphs: string[] }[];
  practice: { question: string; options: { text: string; feedback: string }[]; reflection: string; artifact: string };
};
export type InterculturalCurriculum = { title: string; modules: InterculturalModule[] };
export type LessonMedia = { id: string; video: string; captions: string; poster: string; durationSeconds: number; chapters: { title: string; start: number }[] };
export type TranscriptSection = { title: string; text: string };
/** A community brief offered with the curriculum; `lesson` is the part whose page lists it. */
export type CommunityLink = { id: string; title: string; href: string; prompt: string; lesson: number; standingTribalDeference: boolean };
export type ResourceLink = { title: string; href: string; note?: string };

export const BASE = "/learn/intercultural/curriculum";
export const PROGRESS_KEY = "one-dsd-intercultural-curriculum-progress-v1";
export const DEFERENCE = "We defer to the Office of Indian Affairs and the DHS offices that handle Tribal relations and consultation.";

/** A lesson's media is shown only when its addresses and chapters have the released shape (the original's check). */
export function validLessonMedia(id: string, media: LessonMedia | undefined): media is LessonMedia {
  if (!/^0[1-7]$/.test(id) || !media) return false;
  const base = `/learning/intercultural-curriculum/${id}/`;
  if (media.video !== base + "lesson.mp4" || media.captions !== base + "captions.vtt" || media.poster !== base + "poster.png") return false;
  if (!Number.isFinite(media.durationSeconds) || media.durationSeconds <= 0 || media.chapters.length !== 6) return false;
  return media.chapters.every((chapter, index, list) => Boolean(chapter.title.trim()) && Number.isFinite(chapter.start) && chapter.start >= 0
    && chapter.start < media.durationSeconds && (index === 0 || chapter.start > list[index - 1].start));
}

/** The working-notes companion download. */
export function companionText(modules: InterculturalModule[]): string {
  const reflections = modules.map(module => `Part ${Number(module.id)}: ${module.title}\n${module.practice.reflection}\n\nMy notes:\n\n`).join("\n");
  return `Intercultural understanding in everyday work\n\nUse a non-sensitive example. Keep official records in approved systems. These notes are for your own use.\n\nMY WORKING PLAN\n\nWork step and purpose:\n\nWhat is known and what I need to ask:\n\nWays people can communicate and participate:\n\nWhat I can do and what needs review or approval:\n\nHow I will listen and report back:\n\nWhat I will check and when:\n\n${reflections}`;
}
