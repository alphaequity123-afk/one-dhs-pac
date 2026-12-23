import type { LessonVideo } from "@/lib/rise/videos";

/**
 * A lesson's two-voice discussion, written out. The recording that alternated voices over cards is no longer shown
 * (owner, 2026-12-23); its words are kept as they were, for the owner to edit.
 */
export function LessonConversation({ lesson, title }: { lesson: LessonVideo; title: string }) {
  return <section className="lesson-conversation" aria-label={`Conversation: ${title}`}>
    <details>
      <summary>Read the conversation</summary>
      {lesson.transcript.map((line, i) => <p key={i}>{line}</p>)}
    </details>
  </section>;
}
