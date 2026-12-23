/**
 * Bold, italic and links for words selected in a Words box, so that an author never has to type their marks
 * (./inline.ts). The words are read into runs, the ones selected are changed, and the line is written back, so marks
 * always close and never cross.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { parseMarks, runsText, sameRuns, writeMarks, type Run, type ValueByName } from "./inline.ts";

/** What is selected in some typed words: from one place in them to another, or the caret when the two are one. */
export type Selected = { start: number; end: number };
/** What to do to the words: bold or italic goes on, or off when they all have it; a link gets an address, or loses it. */
export type Dress = "bold" | "italic" | { link: string | null };
/** How the course's values are found by the names typed between {{ and }}, and named again. */
export type ValueNames = { values?: ValueByName; nameOf?: (valueId: string) => string | undefined };
/** The words as they are now, what is selected in them, and whether it was put on or taken off. */
export type Dressed = Selected & { text: string; on: boolean };

type Line = { runs: Run[]; words: string; from: number; to: number };

/** How many of a line's words, as a learner reads them, come before a place in it; -1 where the place is inside a mark. */
function wordsBefore(line: string, at: number, runs: Run[], names: ValueNames): number {
  // A character no one types stands at the place while the line is read.
  let here = "\ue000";
  while (line.includes(here)) here = String.fromCharCode(here.charCodeAt(0) + 1);
  const read = parseMarks(line.slice(0, at) + here + line.slice(at), names.values), found = runsText(read).indexOf(here);
  return found >= 0 && sameRuns(read.map(run => ({ ...run, text: run.text.replace(here, "") })), runs) ? found : -1;
}

const LETTER = /[\p{L}\p{N}'\u2019-]/u;

/** The words of one line that the selection takes in: the word at the caret, or what is selected without the spaces around it. */
function selectedIn(line: string, start: number, end: number, names: ValueNames): Line {
  const runs = parseMarks(line, names.values), words = runsText(runs);
  const near = (from: number, step: 1 | -1) => {
    for (let at = from; at >= 0 && at <= line.length; at += step) { const found = wordsBefore(line, at, runs, names); if (found >= 0) return found; }
    return step < 0 ? 0 : words.length;
  };
  let from = near(start, -1), to = start === end ? from : near(end, 1);
  if (start === end) {
    // A value is shown whole, whatever its name.
    let at = 0;
    const value = runs.find(run => { const found = Boolean(run.value) && from >= at && from <= at + run.text.length; if (!found) at += run.text.length; return found; });
    if (value) return { runs, words, from: at, to: at + value.text.length };
    while (from > 0 && LETTER.test(words[from - 1])) from--;
    while (to < words.length && LETTER.test(words[to])) to++;
  }
  while (from < to && /\s/.test(words[from])) from++;
  while (to > from && /\s/.test(words[to - 1])) to--;
  return { runs, words, from, to };
}

/** The whole of every link that some words of a line touch, taken in with them, and the first one's address. */
function withLinks({ runs, from, to, ...line }: Line): Line & { link?: string } {
  let link: string | undefined, at = 0;
  const spans: { from: number; to: number; href?: string }[] = [];
  for (const run of runs) {
    const last = spans.at(-1), end = at + run.text.length;
    if (last && last.href === run.href) last.to = end; else spans.push({ from: at, to: end, href: run.href });
    at = end;
  }
  const touched = spans.filter(span => span.href && span.from < to && span.to > from);
  link = touched[0]?.href;
  return { ...line, runs, from: Math.min(from, ...touched.map(span => span.from)), to: Math.max(to, ...touched.map(span => span.to)), ...(link ? { link } : {}) };
}

/** Each line of some typed words with the part of it that is selected, or null for a line that has none. */
function linesOf(text: string, { start, end }: Selected, how: Dress, names: ValueNames) {
  let at = 0;
  return text.split("\n").map(line => {
    const first = at, last = at + line.length;
    at = last + 1;
    const inside = start === end ? start >= first && start <= last : start < last && end > first;
    if (!inside) return { line, first, part: null };
    const found = selectedIn(line, Math.max(start - first, 0), Math.min(end - first, line.length), names);
    const part = found.from === found.to ? null : typeof how === "object" ? withLinks(found) : found;
    return { line, first, part };
  });
}

/** The words a selection takes in, and the address of the link they are in. Null when it takes in none. */
export function selectedWords(text: string, selected: Selected, names: ValueNames = {}): { words: string; link?: string } | null {
  const parts = linesOf(text, selected, { link: null }, names).flatMap(({ part }) => (part ? [part as Line & { link?: string }] : []));
  if (!parts.length) return null;
  const link = parts.find(part => part.link)?.link;
  return { words: parts.map(part => part.words.slice(part.from, part.to)).join(" "), ...(link ? { link } : {}) };
}

/** Bold and italic start and end at words: the spaces at either end of them are written outside the marks. */
function hugging(runs: Run[], mark: "strong" | "em"): Run[] {
  return runs.flatMap((run, n) => {
    if (!run[mark] || run.value) return [run];
    const lead = runs[n - 1]?.[mark] ? "" : /^\s*/.exec(run.text)![0], rest = run.text.slice(lead.length), tail = runs[n + 1]?.[mark] ? "" : /\s*$/.exec(rest)![0];
    const { [mark]: _, ...plain } = run;
    return [{ ...plain, text: lead }, { ...run, text: rest.slice(0, rest.length - tail.length) }, { ...plain, text: tail }].filter(piece => piece.text);
  });
}

/** Bold, italic or a link on the words selected, or off them. Null when no words are selected and the caret is in none. */
export function dressWords(text: string, selected: Selected, how: Dress, names: ValueNames = {}): Dressed | null {
  const lines = linesOf(text, selected, how, names);
  if (!lines.some(({ part }) => part)) return null;
  const has = (run: Run) => (how === "bold" ? run.strong : how === "italic" ? run.em : false);
  const each = ({ runs, from, to }: Line, change: (run: Run, inside: boolean) => void) => {
    let at = 0;
    for (const run of runs) {
      const low = Math.min(Math.max(from - at, 0), run.text.length), high = Math.min(Math.max(to - at, 0), run.text.length);
      // A value is one thing: it changes whole, when any of it is selected.
      const cuts = run.value ? [0, run.text.length] : [0, low, high, run.text.length];
      for (let n = 1; n < cuts.length; n++) if (cuts[n] > cuts[n - 1]) change({ ...run, text: run.text.slice(cuts[n - 1], cuts[n]) }, run.value ? high > low : n === 2);
      at += run.text.length;
    }
  };
  let all = true;
  for (const { part } of lines) if (part) each(part, (run, inside) => { if (inside && /\S/.test(run.text) && !has(run)) all = false; });
  const on = typeof how === "object" ? how.link !== null : !all;

  let start = -1, end = -1, at = 0;
  const written = lines.map(({ line, part }) => {
    let out = line;
    if (part) {
      const runs: Run[] = [];
      each(part, (run, inside) => {
        const { strong, em, href, ...plain } = run;
        const style = !inside ? { strong, em, href } : how === "bold" ? { strong: on || undefined, em, href } : how === "italic" ? { strong, em: on || undefined, href } : { strong, em, href: how.link ?? undefined };
        runs.push({ ...plain, ...(style.strong ? { strong: true } : {}), ...(style.em ? { em: true } : {}), ...(style.href ? { href: style.href } : {}) });
      });
      out = writeMarks(typeof how === "object" ? runs : hugging(runs, how === "bold" ? "strong" : "em"), names.nameOf);
      // The words stay selected, inside the marks that are now around them.
      const now = parseMarks(out, names.values), place = Array.from({ length: out.length + 1 }, (_, n) => wordsBefore(out, n, now, names));
      if (start < 0) start = at + Math.max(place.lastIndexOf(part.from), 0);
      end = at + (place.includes(part.to) ? place.indexOf(part.to) : out.length);
    }
    at += out.length + 1;
    return out;
  });
  return { text: written.join("\n"), start, end, on };
}
