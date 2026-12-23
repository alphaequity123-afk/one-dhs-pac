/**
 * Words this program keeps out of its courses, from docs/WRITING-STANDARD.md and the owner's standing choices. The
 * Check panel lists each one it finds as advice, with the word to use instead; it never stops publishing, because a
 * quotation or a source's own wording may need the word.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */

export type AvoidedWord = {
  /** Matched as whole words, whatever their capitals. */
  pattern: RegExp;
  /** What to write instead, as advice. */
  instead: string;
};

export const AVOIDED_WORDS: readonly AvoidedWord[] = [
  { pattern: /\bscenarios?\b/i, instead: "Say “example”." },
  { pattern: /\bfictional\b/i, instead: "Say “example”." },
  { pattern: /\bpilot(?:s|ed|ing)?\b/i, instead: "Say what it is, such as “first round” or “trial run”." },
  { pattern: /\bdigital[\s-]+twins?\b/i, instead: "Say what it is, in plain words." },
  { pattern: /\bequity directors?\b/i, instead: "Say “equity professional”." },
  { pattern: /\bdivision directors?\b/i, instead: "Say “manager”." },
  { pattern: /\bequity and inclusion operations consultants?\b/i, instead: "Say “equity professional”." },
  { pattern: /\b(?:required|mandatory|compulsory)\b/i, instead: "Courses are voluntary. Say what the learner can do, such as “you can”." },
  { pattern: /\b(?:assigned|tracked)\b/i, instead: "Courses are voluntary. Say what the course offers instead." },
  { pattern: /\bclick here\b/i, instead: "Name where the link goes." },
];

export type AvoidedFound = { word: string; instead: string };

/** Each avoided word in some text, once, in the order of the list. */
export function avoidedWords(text: string): AvoidedFound[] {
  const found: AvoidedFound[] = [];
  for (const entry of AVOIDED_WORDS) {
    const match = entry.pattern.exec(text);
    if (match) found.push({ word: match[0], instead: entry.instead });
  }
  return found;
}
