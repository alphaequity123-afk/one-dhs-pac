/** Split a reading into its labeled sections, so a long reading can be opened one section at a time. */
export type ReadingSection = { heading: string | null; paragraphs: string[] };

export function readingSections(paragraphs: string[], isHeading: (paragraph: string) => boolean): ReadingSection[] {
  const sections: ReadingSection[] = [];
  for (const paragraph of paragraphs) {
    if (isHeading(paragraph.trim())) sections.push({ heading: paragraph.trim(), paragraphs: [] });
    else if (sections.length) sections[sections.length - 1].paragraphs.push(paragraph);
    else sections.push({ heading: null, paragraphs: [paragraph] });
  }
  return sections.filter(section => section.paragraphs.length);
}

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

/** A reading is paged only when it is long and has enough sections for paging to help. */
export function shouldPage(sections: ReadingSection[]): boolean {
  const total = sections.reduce((sum, section) => sum + section.paragraphs.reduce((n, p) => n + words(p), 0), 0);
  return sections.length >= 3 && total >= 500;
}
