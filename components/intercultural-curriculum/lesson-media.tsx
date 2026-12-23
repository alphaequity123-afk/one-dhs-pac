import type { TranscriptSection } from "@/lib/intercultural-curriculum/curriculum";

/** The lesson's explainer, as words. The slide recording was taken out (owner, 2026-12-23); its text is unchanged. */
export function InterculturalLessonWords({ title, transcript }: { title: string; transcript: TranscriptSection[] }) {
  return <details><summary>Read the explainer: {title}</summary>{transcript.map(section => <section key={section.title}><h3>{section.title}</h3><p>{section.text}</p></section>)}</details>;
}
