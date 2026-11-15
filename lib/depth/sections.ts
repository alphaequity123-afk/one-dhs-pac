/** Split a reading into its labeled sections, so a long reading can be opened one section at a time. */
export type ReadingSection = { heading: string | null; paragraphs: string[] };

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const sentencesOf = (text: string) => text.split(/(?<=[.!?]["”’)\]]?)\s+(?=[A-Z0-9"“‘(\[])/).map(part => part.trim()).filter(Boolean);

/** Words per page and sentences per paragraph when a reading has lost its own headings and paragraphs. */
const PAGE_WORDS = 350;
const PARAGRAPH_SENTENCES = 5;

/**
 * A reading imported as one long run of text keeps every word, but is broken into ordinary paragraphs
 * of a few sentences and pages of about 350 words, numbered in order.
 */
function pagesOfRunTogether(paragraphs: string[]): ReadingSection[] {
  const sentences = paragraphs.flatMap(sentencesOf);
  const pages: ReadingSection[] = [];
  let page: string[] = [], paragraph: string[] = [], pageWords = 0;
  const closeParagraph = () => { if (paragraph.length) { page.push(paragraph.join(" ")); paragraph = []; } };
  const closePage = () => { closeParagraph(); if (page.length) { pages.push({ heading: `Part ${pages.length + 1}`, paragraphs: page }); page = []; pageWords = 0; } };
  for (const sentence of sentences) {
    paragraph.push(sentence); pageWords += words(sentence);
    if (paragraph.length >= PARAGRAPH_SENTENCES) closeParagraph();
    if (pageWords >= PAGE_WORDS) closePage();
  }
  closePage();
  return pages;
}

export function readingSections(paragraphs: string[], isHeading: (paragraph: string) => boolean): ReadingSection[] {
  const sections: ReadingSection[] = [];
  for (const paragraph of paragraphs) {
    if (isHeading(paragraph.trim())) sections.push({ heading: paragraph.trim(), paragraphs: [] });
    else if (sections.length) sections[sections.length - 1].paragraphs.push(paragraph);
    else sections.push({ heading: null, paragraphs: [paragraph] });
  }
  const kept = sections.filter(section => section.paragraphs.length);
  const longest = Math.max(0, ...paragraphs.map(words));
  // Headings were lost when the reading was imported: rebuild readable paragraphs and pages from its sentences.
  if (kept.length <= 1 && longest >= 600) return pagesOfRunTogether(paragraphs);
  return kept;
}

/** A reading is paged only when it is long and has enough sections for paging to help. */
export function shouldPage(sections: ReadingSection[]): boolean {
  const total = sections.reduce((sum, section) => sum + section.paragraphs.reduce((n, p) => n + words(p), 0), 0);
  return sections.length >= 3 && total >= 500;
}
