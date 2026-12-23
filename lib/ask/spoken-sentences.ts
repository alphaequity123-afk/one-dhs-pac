/**
 * Ask read aloud while it is written (owner, 2026-12-22: John is heard within seconds, not after the whole answer).
 * This file only decides which sentences are ready to be spoken; it plays nothing and calls nothing.
 */

/** Text before the suggested follow-up questions, which are shown as choices rather than read. */
export const spokenPart = (text: string) => text.split(/^[ \t]*[*_#]*[ \t]*Questions to explore next/im)[0];

const ABBREVIATION = /(?:^|[\s(])(?:[A-Z]|e\.g|i\.e|Mr|Mrs|Ms|Dr|St|vs|etc|No|U\.S|Minn|Jan|Feb|Mar|Apr|Aug|Sept|Oct|Nov|Dec)\.$/;
/** A piece shorter than this is joined to the next one, so a heading or "Yes." is not read as a clipped fragment. */
const SHORTEST = 25;
/** The voice service takes at most 600 characters in one request. */
export const LONGEST_READING = 560;

/** Splits one long reading at a comma, semicolon or space so that no request is refused for its length. */
export function withinLimit(text: string, limit = LONGEST_READING): string[] {
  const parts: string[] = [];
  let rest = text;
  while (rest.length > limit) {
    const head = rest.slice(0, limit);
    const at = Math.max(head.lastIndexOf("; "), head.lastIndexOf(", "), head.lastIndexOf(": "));
    const cut = at > limit / 2 ? at + 1 : head.lastIndexOf(" ") > 0 ? head.lastIndexOf(" ") : limit;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

/**
 * The whole sentences in the text written so far, cleaned for speaking by `clean`. While the answer is being written
 * the unfinished end is left out; with `final`, everything is used. The same beginning always gives the same
 * sentences, so the reader can compare a longer text with what was already spoken.
 */
export function sentencesToSpeak(text: string, clean: (piece: string) => string, final = false): string[] {
  const body = spokenPart(text);
  const pieces: string[] = [];
  let start = 0;
  // A sentence ends at . ! or ? (with any closing marks and citation numbers) before a space, at a line break, or at the
  // end of the text: the server sends only whole checked sentences and trims them, so waiting for a space would hold
  // each one back until the next was written.
  const boundary = /([.!?]["'”’)\]*_]*(?:[ \t]*\[\d+(?:\s*[,;]\s*\d+)*\])*)([ \t]+|$)|(\n+)/g;
  for (let m: RegExpExecArray | null; (m = boundary.exec(body));) {
    const candidate = body.slice(start, m.index + (m[1]?.length ?? 0));
    if (m[1] && (ABBREVIATION.test(candidate.trimEnd()) || /^\s*\d+\.$/.test(candidate))) continue;
    pieces.push(candidate);
    start = m.index + m[0].length;
  }
  // Suggested questions after the text mean that the text above them is complete.
  if ((final || body.length < text.length) && body.slice(start).trim()) pieces.push(body.slice(start));
  const sentences: string[] = [];
  let carry = "";
  for (const piece of pieces) {
    const spoken = clean(piece).replace(/\s+/g, " ").trim();
    if (/[\p{L}\p{N}]/u.test(spoken)) carry = carry ? `${carry} ${spoken}` : spoken;
    if (carry.length >= SHORTEST) { sentences.push(...withinLimit(carry)); carry = ""; }
  }
  if (carry && final) sentences.push(carry);
  return sentences;
}

/** How many sentences at the start of both lists are the same. */
export function sameStart(a: readonly string[], b: readonly string[]): number {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
}
