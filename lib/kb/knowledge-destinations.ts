export const KNOWLEDGE_DESTINATIONS = [
  { id: "audio", title: "Audio library", href: "/audio-library", names: ["audio", "audio library", "podcasts", "recordings", "course recordings"], description: "Listen to conversations and course recordings, or read their transcripts." },
  { id: "books", title: "Books and reading summaries", href: "/library?collection=reading-collection", names: ["books", "reading collection", "reading summaries", "book summaries"], description: "Browse the reading collection and open a title to read its program summary." },
  { id: "aids", title: "Job aids and checklists", href: "/library/formats/job-aids", names: ["job aids", "checklists", "job aids and checklists"], description: "Find a standalone tool or open the job aid inside a course." },
  { id: "reflections", title: "Reflection activities", href: "/library/formats/reflections", names: ["reflections", "reflection activities", "reflection pieces"], description: "Find a reflection piece or open the practice and reflection section of a lesson." },
  { id: "courses", title: "Courses", href: "/library?collection=courses", names: ["courses", "elearnings", "e-learning courses"], description: "Browse courses by title and open a course to see its lessons." },
] as const;

/** A whole-question match keeps specific topics, comparisons and contextual follow-ups in normal retrieval. */
export function knowledgeDestination(question: string) {
  const match = /^(?:where (?:can i find|do i find|are|is)|open|show me|take me to|browse) (?:the |all )?(.+?)\s*[?.!]*$/i.exec(question.trim());
  return match ? KNOWLEDGE_DESTINATIONS.find(d => d.names.some(n => n === match[1].toLowerCase())) : undefined;
}
