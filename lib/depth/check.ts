/**
 * Checks for the shorter versions of a reading. Both are made of the reading's own sentences, so they
 * must be word for word, of a sensible length, and free of the wording the owner has ruled out.
 */
import { isVerbatim } from "./extract.ts";

export type DepthDraft = { brief: string; working: string };
export type DepthCheck = { ok: boolean; problems: string[] };

/** A reading shorter than this has a Brief only: its full text is already a working length. */
export const WORKING_MIN_BODY_WORDS = 400;
export const BRIEF_WORDS: [number, number] = [25, 90];
export const WORKING_WORDS: [number, number] = [90, 240];

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

function wordingProblems(text: string, name: string): string[] {
  const problems: string[] = [];
  if (/\bAI\b|artificial intelligence|\btutor/i.test(text)) problems.push(`${name}: banned word`);
  if (/\bparticipation is (?:optional|voluntary)\b|\btraining credit\b|\bvoluntary\b|\bself-directed\b/i.test(text)) problems.push(`${name}: system language about participation`);
  if (/\b(?:responsible|appropriate|right|proper|designated|relevant) (?:[a-z-]+ ){0,2}offices?\b/.test(text)) problems.push(`${name}: says "office" for whoever is responsible`);
  return problems;
}

export function checkBrief(brief: string, body: string): DepthCheck {
  const problems: string[] = [];
  const count = words(brief);
  if (count < BRIEF_WORDS[0] || count > BRIEF_WORDS[1]) problems.push(`brief length ${count} words (allowed ${BRIEF_WORDS[0]}-${BRIEF_WORDS[1]})`);
  if (!isVerbatim(brief, body)) problems.push("brief is not word for word from the full text");
  problems.push(...wordingProblems(brief, "brief"));
  return { ok: problems.length === 0, problems };
}

export function checkWorking(working: string, body: string): DepthCheck {
  const problems: string[] = [];
  const count = words(working);
  if (count < WORKING_WORDS[0] || count > WORKING_WORDS[1]) problems.push(`working length ${count} words (allowed ${WORKING_WORDS[0]}-${WORKING_WORDS[1]})`);
  if (!isVerbatim(working, body)) problems.push("working is not word for word from the full text");
  problems.push(...wordingProblems(working, "working"));
  return { ok: problems.length === 0, problems };
}

export function checkDepthDraft(draft: DepthDraft, source: { body: string }): DepthCheck {
  const needsWorking = words(source.body) >= WORKING_MIN_BODY_WORDS;
  const problems = [...checkBrief(draft.brief, source.body).problems];
  if (draft.working) {
    if (!needsWorking) problems.push("working must be empty for a reading this short");
    else problems.push(...checkWorking(draft.working, source.body).problems);
    if (words(draft.brief) >= words(draft.working)) problems.push("brief is not shorter than working");
  }
  return { ok: problems.length === 0, problems: Array.from(new Set(problems)) };
}
