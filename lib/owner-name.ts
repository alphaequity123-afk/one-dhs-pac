/**
 * Owner rule, December 20, 2026, for both applications: the program owner's name does not appear anywhere a
 * reader can see it or Ask can say it, and neither does the retired term "digital" + "twin". This is the one place that
 * removes them from text the application did not write itself: Ask's answers, imported library text and
 * records kept from earlier work. Written content is corrected at its source; tests/no-owner-name.test.ts
 * checks that nothing served still carries either.
 *
 * The patterns are spelled so this file does not itself contain the name.
 */

/** The owner's email address, his full name (any case), or his initial and surname, with an optional possessive. */
const EMAIL = /\bg(?:ary)\.?b(?:anks)@[\w.-]+\.[a-z]{2,}\b/gi;
const NAME = /\bg(?:ary)\s+(?:[a-z]\.\s+)?b(?:anks)\b(['’]s)?/gi;
/** Case-sensitive, so "e.g. banks" is never read as an initial and surname. */
const INITIAL = /\bG\.\s?B(?:anks)\b(['’]s)?/g;
const TWIN = /\bdigital[\s-]twin(s)?\b/gi;

const sentenceStart = (text: string, offset: number) => offset === 0 || /(?:[.!?]["”’)]?\s+|\n\s*)$/.test(text.slice(Math.max(0, offset - 4), offset));
const capitalized = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/**
 * Replace the owner's name with "the program owner" and the retired term with "digital model", capitalized at the
 * start of a sentence. With `midSentence`, text placed after other words (a "by …" line) stays lower case.
 */
export function withoutOwnerName(text: string, options: { midSentence?: boolean } = {}): string {
  if (!text) return text;
  const fit = (value: string, offset: number, all: string) => (!options.midSentence || offset > 0) && sentenceStart(all, offset) ? capitalized(value) : value;
  return text
    .replace(EMAIL, (_match, offset: number, all: string) => fit("the program owner", offset, all))
    .replace(NAME, (_match, possessive: string | undefined, offset: number, all: string) => fit(`the program owner${possessive ?? ""}`, offset, all))
    .replace(INITIAL, (_match, possessive: string | undefined, offset: number, all: string) => fit(`the program owner${possessive ?? ""}`, offset, all))
    .replace(TWIN, (match: string, plural: string | undefined, offset: number, all: string) => {
      const value = `digital model${plural ?? ""}`;
      return match.charAt(0) === "D" ? capitalized(value) : fit(value, offset, all);
    });
}

/** Whether text still carries the owner's name or the retired term. */
export function carriesOwnerName(text: string): boolean {
  return withoutOwnerName(text) !== text;
}
