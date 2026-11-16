/** Preserve the program's full authored reading, not only its discovery summary. */
export type BookReading = {
  id: string; title: string; authors: string; editionNote: string; sourceUrl: string;
  overview: string[]; summary: string[]; mainPoints: string[]; relevance: string[]; questions: string[];
};
export function bookReadingBody(reading: BookReading): string {
  const sections = [reading.overview, reading.summary, reading.mainPoints, reading.relevance, reading.questions];
  if (sections.some(section => !Array.isArray(section) || section.some(text => typeof text !== "string"))) throw new Error(`Invalid reading sections: ${reading.id}`);
  if (!reading.summary.length) throw new Error(`Full explanation is missing: ${reading.id}`);
  return [reading.title, reading.authors, reading.editionNote, "Overview", ...reading.overview,
    "Detailed summary", ...reading.summary, "Key points", ...reading.mainPoints,
    "Application to the work", ...reading.relevance, "Questions for reflection", ...reading.questions,
    "Publication details", reading.sourceUrl].filter(Boolean).join("\n\n");
}
