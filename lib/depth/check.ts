/**
 * Automatic checks for the shorter versions of a reading. A Brief or Working version may only
 * restate what the full text says, so every number, name, acronym and quotation in it must
 * appear in the full text, and it must follow the owner's wording rules.
 */
export type DepthDraft = { brief: string; working: string };
export type DepthCheck = { ok: boolean; problems: string[] };

/** A reading shorter than this has a Brief only: its full text is already a working length. */
export const WORKING_MIN_BODY_WORDS = 400;

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const fold = (text: string) => text.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[‐‑–—]/g, "-").replace(/\s+/g, " ");

/** Numbers as written, with separators normalized so "1,200" and "1200" match. */
function numbers(text: string): string[] {
  return (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map(n => n.replace(/,/g, "").replace(/\.$/, ""));
}

/** Capitalized words that are not simply the first word of a sentence or list item: these are names. */
function nameWords(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(/[A-Za-z][A-Za-z'’-]*/g)) {
    const word = match[0];
    if (!/^[A-Z]/.test(word)) continue;
    const before = text.slice(Math.max(0, match.index - 4), match.index);
    const startsSentence = match.index === 0 || /(?:[.!?:]["”’)]?\s+|\n\s*(?:\d+\.\s+|[-•]\s+)?|^\s*\d+\.\s+)$/.test(before) || /\d\.\s$/.test(before);
    // An acronym is checked wherever it stands; an ordinary capitalized word only when it is not opening a sentence.
    if (startsSentence && !/^[A-Z]{2,}/.test(word)) continue;
    found.push(word.replace(/['’]s$/, ""));
  }
  return found;
}

export function checkDepthDraft(draft: DepthDraft, source: { title: string; body: string; summary?: string; parentTitle?: string | null }): DepthCheck {
  const problems: string[] = [];
  const full = fold([source.title, source.parentTitle ?? "", source.summary ?? "", source.body].join("\n"));
  const fullWords = new Set(full.split(/[^a-z0-9'-]+/).flatMap(word => [word, word.replace(/'s$/, ""), word.replace(/s$/, "")]));
  const fullNumbers = new Set(numbers(full));
  const bodyWords = words(source.body);
  const needsWorking = bodyWords >= WORKING_MIN_BODY_WORDS;
  const briefWords = words(draft.brief), workingWords = words(draft.working);
  if (briefWords < 18 || briefWords > 95) problems.push(`brief length ${briefWords} words (allowed 18-95)`);
  if (needsWorking) {
    if (workingWords < 70 || workingWords > 270) problems.push(`working length ${workingWords} words (allowed 70-270)`);
    if (briefWords >= workingWords) problems.push("brief is not shorter than working");
  } else if (workingWords) problems.push("working must be empty for a reading this short");
  for (const [name, text] of [["brief", draft.brief], ["working", draft.working]] as const) {
    if (!text) continue;
    // List numbering ("1. Send...", "2. Ask...") is layout, not a fact from the reading.
    const withoutNumbering = text.replace(/(^|[\n.!?]\s*)\d{1,2}\.\s+(?=[A-Z"“])/g, "$1");
    for (const number of numbers(withoutNumbering)) if (!fullNumbers.has(number)) problems.push(`${name}: number ${number} is not in the full text`);
    for (const match of text.matchAll(/"([^"\n]{12,})"|“([^”\n]{12,})”/g)) {
      const quote = fold(match[1] ?? match[2]).replace(/[.,;:!?]+$/, "");
      if (!full.includes(quote)) problems.push(`${name}: quotation not found in the full text: ${quote.slice(0, 60)}`);
    }
    for (const word of nameWords(withoutNumbering)) {
      const key = fold(word);
      if (key.length < 2 || fullWords.has(key) || fullWords.has(key.replace(/s$/, "")) || key.split("-").every(part => fullWords.has(part))) continue;
      problems.push(`${name}: name "${word}" is not in the full text`);
    }
    if (/\bAI\b|artificial intelligence|\btutor/i.test(text)) problems.push(`${name}: banned word`);
    if (/\b(?:we|us|our|ours)\b/i.test(text) && !/\b(?:we|us|our|ours)\b/i.test(source.body)) problems.push(`${name}: speaks as "we"`);
    if (/https?:\/\/|www\./i.test(text)) problems.push(`${name}: contains a web address`);
    if (/^#{1,6}\s|\*\*|__|`/m.test(text)) problems.push(`${name}: contains markup`);
    if (/^(?:this (?:reading|lesson|course|resource|section|page|document|brief)|in this (?:reading|lesson|course))\b/i.test(text.trim())) problems.push(`${name}: opens by describing the reading instead of stating its content`);
    if (/\b(?:voluntary|training credit|not (?:saved|recorded)|participation is)\b/i.test(text)) problems.push(`${name}: system language about participation`);
  }
  return { ok: problems.length === 0, problems: Array.from(new Set(problems)).slice(0, 12) };
}
