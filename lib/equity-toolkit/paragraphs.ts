/**
 * Owner rule (2026-12-01): no wall of text on any page. A paragraph of more than about 110 words is
 * set as paragraphs of whole sentences. Only the layout of the words changes; every word stays.
 */
const ABBREVIATIONS = /(?:\b(?:St|Dr|Mr|Mrs|Ms|Mt|No|vs|etc|Inc|Co|Jr|Sr|Ave|Rev|Gov|Sen|Rep|Jan|Feb|Mar|Apr|Aug|Sept?|Oct|Nov|Dec|Fig|al|approx|e\.g|i\.e)|\b[A-Z]|\bU\.S|\bD\.C)\.$/;
const TARGET = 650;
const LIMIT = 700;

/** Splits plain text into paragraphs of whole sentences of about 650 characters; short text is returned whole. */
export function sentenceGroups(text: string, target = TARGET): string[] {
  if (text.length <= LIMIT) return [text];
  const sentences: string[] = [];
  let start = 0;
  const boundary = /([.!?][”"’)\]]?)\s+(?=[“"‘(]?[A-Z0-9])/g;
  for (let m = boundary.exec(text); m; m = boundary.exec(text)) {
    const end = m.index + m[1].length;
    if (ABBREVIATIONS.test(text.slice(Math.max(start, end - 12), end))) continue;
    sentences.push(text.slice(start, end).trim());
    start = boundary.lastIndex;
  }
  sentences.push(text.slice(start).trim());
  const groups: string[] = [];
  let current = "";
  for (const sentence of sentences.filter(Boolean)) {
    if (current && current.length + sentence.length + 1 > target) { groups.push(current); current = sentence; }
    else current = current ? `${current} ${sentence}` : sentence;
  }
  if (current) groups.push(current);
  return groups;
}
