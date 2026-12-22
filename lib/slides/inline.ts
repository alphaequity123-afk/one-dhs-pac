/**
 * Words inside a paragraph: runs of text, each plain, bold, italic, a link, or showing a value.
 *
 * Authors type three simple marks, shown under each field in the editor: **bold**, *italic* and [words](address), and
 * {{Value name}} to show one of the course's values. The course file keeps them as structured runs, so the player
 * never reads markup: it draws each run with textContent. A backslash before a mark character keeps it as a
 * character: \* \[ \] \{ \\.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */

export type Run = { text: string; strong?: true; em?: true; href?: string; value?: string };

/** Links are https: addresses or addresses on this site ("/learn/..."). */
export function isAllowedLink(href: string): boolean {
  if (/^\/(?!\/)\S*$/.test(href)) return true;
  if (!/^https:\/\/\S+$/.test(href)) return false;
  try {
    return new URL(href).protocol === "https:";
  } catch {
    return false;
  }
}

type Style = { strong?: true; em?: true; href?: string };
const sameStyle = (a: Style, b: Style) => a.strong === b.strong && a.em === b.em && a.href === b.href;

/** Where a mark closes, or -1. Escaped characters are skipped; a single * skips over a ** pair inside it. */
function closing(text: string, mark: "**" | "*", from: number): number {
  for (let at = from; at < text.length; at++) {
    if (text[at] === "\\") { at++; continue; }
    if (mark === "**" && text.startsWith("**", at)) return at;
    if (mark === "*" && text.startsWith("**", at)) {
      const end = closing(text, "**", at + 2);
      if (end < 0) return -1;
      at = end + 1;
      continue;
    }
    if (mark === "*" && text[at] === "*") return at;
  }
  return -1;
}

/** Finds a value by the name an author typed between {{ and }}: its id, or undefined. */
export type ValueByName = (name: string) => string | undefined;

/** The names typed between {{ and }} in some words, in order. */
export function valueMarks(source: string): string[] {
  const names: string[] = [];
  for (let at = 0; at < source.length; at++) {
    if (source[at] === "\\") { at++; continue; }
    if (source.startsWith("{{", at)) {
      const end = source.indexOf("}}", at + 2);
      if (end > at + 2) { names.push(source.slice(at + 2, end).trim()); at = end + 1; }
    }
  }
  return names;
}

/**
 * Turns typed words with marks into runs. Marks that are not closed stay as typed characters. A {{Value name}} mark
 * becomes a run that shows the value, when `values` finds the name; otherwise it stays as typed.
 */
export function parseMarks(source: string, values?: ValueByName): Run[] {
  const runs: Run[] = [];
  const push = (text: string, style: Style) => {
    if (!text) return;
    const last = runs.at(-1);
    if (last && last.value === undefined && sameStyle(last, style)) last.text += text;
    else runs.push({ text, ...(style.strong ? { strong: true } : {}), ...(style.em ? { em: true } : {}), ...(style.href ? { href: style.href } : {}) });
  };
  const parse = (text: string, style: Style) => {
    let buffer = "";
    for (let at = 0; at < text.length;) {
      const char = text[at];
      if (char === "\\" && at + 1 < text.length && /[\\*[\](){}]/.test(text[at + 1])) {
        buffer += text[at + 1];
        at += 2;
        continue;
      }
      if (values && text.startsWith("{{", at)) {
        const end = text.indexOf("}}", at + 2);
        const name = end > at + 2 ? text.slice(at + 2, end).trim() : "";
        const id = name ? values(name) : undefined;
        if (id) {
          push(buffer, style);
          buffer = "";
          runs.push({ text: name, ...(style.strong ? { strong: true } : {}), ...(style.em ? { em: true } : {}), ...(style.href ? { href: style.href } : {}), value: id });
          at = end + 2;
          continue;
        }
      }
      if (text.startsWith("**", at)) {
        const end = closing(text, "**", at + 2);
        if (end > at + 2) {
          push(buffer, style);
          buffer = "";
          parse(text.slice(at + 2, end), { ...style, strong: true });
          at = end + 2;
          continue;
        }
      } else if (char === "*") {
        const end = closing(text, "*", at + 1);
        if (end > at + 1) {
          push(buffer, style);
          buffer = "";
          parse(text.slice(at + 1, end), { ...style, em: true });
          at = end + 1;
          continue;
        }
      } else if (char === "[" && !style.href) {
        let close = -1;
        for (let i = at + 1; i < text.length; i++) {
          if (text[i] === "\\") { i++; continue; }
          if (text[i] === "]") { close = i; break; }
        }
        const paren = close > at + 1 && text[close + 1] === "(" ? text.indexOf(")", close + 2) : -1;
        const href = paren > 0 ? text.slice(close + 2, paren).trim() : "";
        if (href && !/\s/.test(href)) {
          push(buffer, style);
          buffer = "";
          parse(text.slice(at + 1, close), { ...style, href });
          at = paren + 1;
          continue;
        }
      }
      buffer += char;
      at++;
    }
    push(buffer, style);
  };
  parse(source, {});
  return runs;
}

const escapeMarks = (text: string) => text.replace(/[\\*[\]]|\{(?=\{)/g, c => "\\" + c);

/**
 * Runs back into typed words with marks: the field the editor shows. A value's run is written as {{its name}}, with
 * the name `nameOf` gives (the course's value names can change), or as its words when there is none.
 */
export function writeMarks(runs: Run[], nameOf?: (valueId: string) => string | undefined): string {
  return runs.map(run => {
    const name = run.value && nameOf ? nameOf(run.value) : undefined;
    let text = name ? `{{${name}}}` : escapeMarks(run.text);
    if (run.em) text = `*${text}*`;
    if (run.strong) text = `**${text}**`;
    if (run.href) text = `[${text}](${run.href})`;
    return text;
  }).join("");
}

/** The plain words of some runs. */
export const runsText = (runs: Run[]) => runs.map(run => run.text).join("");

/** One paragraph's runs from plain words, with no marks. */
export const plainRuns = (text: string): Run[] => [{ text }];
