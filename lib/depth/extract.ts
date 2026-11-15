/**
 * The Brief and Working versions of a reading are made only of the reading's own sentences, chosen and
 * kept in order. Nothing is written, so nothing can be added, softened or strengthened.
 *
 * The imported readings mix prose with page furniture: headings, quiz options and feedback, labels,
 * table cells and file paths. Only complete prose sentences may be chosen, and a sentence that leans on
 * the one before it ("This...", a figure whose source is named just before) is kept with it or not at all.
 */
export type Sentence = { index: number; text: string; paragraph: number; line: number; selectable: boolean; needs?: number };

/** Section labels whose content is an exercise's answer, its feedback, or reference lists. */
const CLOSED_SECTIONS = new Set([
  "Check your understanding", "Review your reasoning", "Answer review", "Feedback for the correct response", "Feedback for another response",
  "Available categories", "Items to categorize", "Prompt", "Explanation", "Practice situation", "Response to this choice", "Practice and reflection",
  "Sources", "Recorded introduction",
]);
const ANSWER_LINE = /\b(?:correct|recommended|best|strongest) (?:response|answer|option|choice)\b|^\s*(?:Option|Choice)\s+\w+\s*[:.]|^\s*Response to this choice|^\s*Feedback\b/i;
/** Labels and field names, not prose: "Purpose: ...", "How an Equity Director can use it: ...". */
const LABELED = /^(?:[A-Z][A-Za-z ,'’()-]{0,60}):\s/;
/** Lines about using the page itself rather than the work. */
const PAGE_TALK = /\b(?:activity below|the feedback will|choose the response|you can revise|pause (?:here|and)|at your own pace|self-directed|voluntary|optional|for practice|no need to enter|in the next lesson|in this lesson|welcome\b|this learning is|read the feedback|change your answer|try again|you can pause|take a break|companion sheet|beside the lesson|in the activity)\b/i;
/** A sentence that refers back to what came before it. */
const LEANS_BACK = /^(?:It|Its|This|These|That|Those|They|Their|Them|Such|He|She|His|Her|Both|Each of them|Here|There,|Instead|However|But|Also|So|Then|Otherwise|Even so)\b/;
/** Words that name where a figure comes from. */
const SOURCE_WORDS = /\b(?:study|studies|survey|report|reports|according|found|census|estimate|estimated|data|analysis|review|research|researchers|professor|author|authors|presentation|published|compass|mdh|mpr|interview)\b/i;

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const isProse = (text: string) => /^["“‘(]?[A-Z0-9]/.test(text) && /[.!]["”’)\]]?$/.test(text) && words(text) >= 6 && !/\|/.test(text) && !/^\/|https?:\/\/|\.(?:mp4|vtt|png|jpe?g|pdf)\b/i.test(text);

/** Split a reading into sentences, remembering where each came from and whether it may be chosen. */
export function sentencesOf(body: string, isHeading: (paragraph: string) => boolean): Sentence[] {
  const sentences: Sentence[] = [];
  let closed = false, line = 0;
  body.split(/\n{2,}/).map(paragraph => paragraph.trim()).filter(Boolean).forEach((paragraph, paragraphIndex) => {
    if (isHeading(paragraph)) { closed = CLOSED_SECTIONS.has(paragraph); return; }
    let quiz = false;
    for (const raw of paragraph.split(/\n/)) {
      line++;
      const text0 = raw.trim();
      if (!text0) continue;
      // A short line without closing punctuation is a heading: it ends any quiz block above it.
      if (!/[.!?]["”’)\]]?$/.test(text0) && words(text0) <= 12) { quiz = false; sentences.push({ index: sentences.length + 1, text: text0, paragraph: paragraphIndex, line, selectable: false }); continue; }
      const startsQuiz = /\?["”’)]?$/.test(text0);
      const pieces = text0.split(/(?<=[.!?]["”’)\]]?)\s+(?=[A-Z0-9"“‘(\[])/).map(piece => piece.trim()).filter(Boolean);
      pieces.forEach((text, at) => {
        const previous = sentences[sentences.length - 1];
        const selectable = !closed && !quiz && !startsQuiz && isProse(text) && !ANSWER_LINE.test(text) && !LABELED.test(text) && !PAGE_TALK.test(text);
        // Leaning back on the sentence before it, in the same line: keep them together.
        const leans = at > 0 && previous?.selectable && (LEANS_BACK.test(text) || (/\d/.test(text) && SOURCE_WORDS.test(previous.text) && !SOURCE_WORDS.test(text)));
        sentences.push({ index: sentences.length + 1, text, paragraph: paragraphIndex, line, selectable: selectable && (!LEANS_BACK.test(text) || Boolean(leans)), needs: leans ? previous.index : undefined });
      });
      // After a question, the options and their feedback follow until the next heading.
      if (startsQuiz) quiz = true;
    }
  });
  return sentences;
}

/** The reading as the selector sees it: each sentence that may be chosen carries its number. */
export function numberedText(sentences: Sentence[]): string {
  let out = "", paragraph = -1, line = -1;
  for (const sentence of sentences) {
    if (sentence.paragraph !== paragraph) { out += out ? "\n\n" : ""; paragraph = sentence.paragraph; }
    else out += sentence.line !== line ? "\n" : " ";
    line = sentence.line;
    out += sentence.selectable ? `[${sentence.index}] ${sentence.text}` : sentence.text;
  }
  return out;
}

/**
 * Put the chosen sentences back together in the reading's order. The choice is given most important first;
 * sentences are taken in that order, each with any sentence it leans on, until the word limit is reached.
 */
export function assembleWorking(sentences: Sentence[], chosen: number[], maxWords = Infinity): { text: string; words: number; invalid: number[] } {
  const byIndex = new Map(sentences.map(sentence => [sentence.index, sentence]));
  const invalid = chosen.filter(index => !byIndex.get(index)?.selectable);
  const kept = new Map<number, Sentence>();
  let total = 0;
  for (const index of Array.from(new Set(chosen))) {
    const group: Sentence[] = [];
    let current = byIndex.get(index);
    // Follow the chain back: a sentence that leans on one that leans on another brings both.
    while (current && !kept.has(current.index) && !group.includes(current)) {
      group.unshift(current);
      current = current.needs ? byIndex.get(current.needs) : undefined;
    }
    if (!group.length || !group[group.length - 1].selectable || group.slice(0, -1).some(s => !isProse(s.text))) continue;
    const size = group.reduce((sum, sentence) => sum + words(sentence.text), 0);
    if (total + size > maxWords) continue;
    for (const sentence of group) kept.set(sentence.index, sentence);
    total += size;
  }
  const ordered = [...kept.values()].sort((a, b) => a.index - b.index);
  const paragraphs: string[] = [];
  let paragraph = -1, line = -1;
  for (const sentence of ordered) {
    if (sentence.paragraph !== paragraph) paragraphs.push(sentence.text);
    else paragraphs[paragraphs.length - 1] += (sentence.line !== line ? "\n" : " ") + sentence.text;
    paragraph = sentence.paragraph; line = sentence.line;
  }
  const text = paragraphs.join("\n\n");
  return { text, words: words(text), invalid };
}

/** True when every sentence appears, word for word, in the reading. */
export function isVerbatim(text: string, body: string): boolean {
  const fold = (value: string) => value.replace(/\s+/g, " ").trim();
  const source = fold(body);
  return text.split(/\n+/).every(line => line.trim() === "" || line.split(/(?<=[.!?]["”’)\]]?)\s+(?=[A-Z0-9"“‘(\[])/).every(piece => source.includes(fold(piece))));
}
