/**
 * The words the editor writes into a new course, slide or object, for the author to write over. The checks list them
 * until they are replaced (./checks.ts), and a field that still holds them has them selected when it is entered, so
 * what is typed, pasted or dictated takes their place (components/slide-builder/fields.tsx).
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { WORDS } from "./builder-words.ts";
import { DESIGNS } from "./designs.ts";

const plain = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();
/** Whether two texts say the same, whatever their spaces and capitals. */
export const sameWords = (a: string, b: string) => plain(a) === plain(b);

/** The words of a new text, or of a design's places for words. */
export const STARTER_WORDS: readonly string[] = [
  ...new Set([
    WORDS.starter.text,
    ...Object.values(DESIGNS).flatMap(design => design.placeholders.map(placeholder => placeholder.starter ?? "")).filter(Boolean),
  ]),
];

/** A new practice question's words. "True" and "False" are answers as they stand. */
export const STARTER_CHOICES: readonly string[] = [...new Set(Object.values(WORDS.starter.questions).flatMap(question => [
  question.prompt, ...("choices" in question ? question.choices.flatMap(choice => [choice.text, choice.feedback]) : []),
]))].filter(text => !["True", "False"].includes(text));

export const isStarter = (text: string, list: readonly string[]) => list.some(entry => sameWords(entry, text));

const S = WORDS.starter;
/** Everything else a field can start with: titles, labels, cards, and the groups and statements of a sorting question. */
const STARTER_REST: readonly string[] = [
  S.courseTitle, S.summary, S.section, S.newSection, S.slide, S.button, S.panelHeading, S.script,
  ...S.questions.sort.groups, ...S.questions.sort.items.flatMap(item => [item.text, item.feedback]),
];
// A card's words have its number in them. The most a slide is likely to have.
const CARDS: readonly string[] = Array.from({ length: 24 }, (_, n) => S.card(n + 1)).flatMap(card => [card.front, card.back]);
const ALL = new Set([...STARTER_WORDS, ...STARTER_CHOICES, ...STARTER_REST, ...CARDS].map(plain));

/** Whether a field still holds what it started with. */
export const isStarterText = (text: string): boolean => ALL.has(plain(text));
