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

/** An address as someone types or pastes it, ready for a link: "mn.gov/dhs" starts with https:, and spaces and brackets are written as addresses have them. Null when it cannot be one. */
export function asLink(typed: string): string | null {
  const text = typed.trim().replace(/[()\s]/g, character => (character === "(" ? "%28" : character === ")" ? "%29" : "%20"));
  const whole = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?=[/?#:]|$)/i.test(text) ? `https://${text}` : text;
  return isAllowedLink(whole) ? whole : null;
}

type Style = { strong?: true; em?: true; href?: string };
const sameStyle = (a: Style, b: Style) => a.strong === b.strong && a.em === b.em && a.href === b.href;

/**
 * Where a mark closes, or -1. Escaped characters are skipped. Inside one mark, a pair of the other mark is skipped
 * whole, so bold can hold italic and italic can hold bold. Where three stars meet ("*a***b**"), the reading that
 * closes both marks wins: a single * that would leave its italic unclosed closes it instead.
 */
function closing(text: string, mark: "**" | "*", from: number): number {
  for (let at = from; at < text.length; at++) {
    if (text[at] === "\\") { at++; continue; }
    // A link is read on its own: no mark outside it closes inside its words.
    if (text[at] === "[") { const end = linkEnd(text, at); if (end > 0) { at = end - 1; continue; } }
    if (mark === "**") {
      if (text.startsWith("**", at)) return at;
      if (text[at] === "*") {
        // An italic pair inside the bold, when the bold still closes after it; otherwise the star is a character.
        const end = closing(text, "*", at + 1);
        if (end > at + 1) {
          const after = closing(text, "**", end + 1);
          if (after >= 0) return after;
        }
      }
      continue;
    }
    if (text.startsWith("**", at)) {
      const end = closing(text, "**", at + 2);
      if (end > at + 2) {
        const after = closing(text, "*", end + 2);
        if (after >= 0) return after;
      }
      // Where three stars meet ("*a***b**"), the first closes this italic when the bold cannot close it too.
      if (at > from && text.startsWith("***", at)) return at;
      at++;
      continue;
    }
    if (text[at] === "*") return at;
  }
  return -1;
}

/** Where a link that starts at `at` ("[words](address)") ends, just past its ")", or -1 when it is not a link. */
function linkEnd(text: string, at: number): number {
  let close = -1;
  for (let i = at + 1; i < text.length; i++) {
    if (text[i] === "\\") { i++; continue; }
    if (text[i] === "]") { close = i; break; }
  }
  const paren = close > at + 1 && text[close + 1] === "(" ? text.indexOf(")", close + 2) : -1;
  const href = paren > 0 ? text.slice(close + 2, paren).trim() : "";
  return href && !/\s/.test(href) ? paren + 1 : -1;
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
 *
 * Where three stars open marks ("***"), both readings are tried, bold outside and italic outside, and the one that
 * leaves fewer stars unclosed is kept (bold outside when they tie). So whatever `writeMarks` writes reads back the same.
 */
export function parseMarks(source: string, values?: ValueByName): Run[] {
  const memo = new Map<string, Parsed>();
  const parse = (text: string, style: Style): Parsed => {
    const key = `${style.strong ? 1 : 0}${style.em ? 1 : 0}${style.href ?? ""}\u0000${text}`;
    const known = memo.get(key);
    if (known) return known;
    const runs: Run[] = [];
    let strays = 0;
    const push = (more: Run[]) => {
      for (const run of more) {
        const last = runs.at(-1);
        if (last && last.value === undefined && run.value === undefined && sameStyle(last, run)) runs[runs.length - 1] = { ...last, text: last.text + run.text };
        else runs.push(run);
      }
    };
    const plain = (words: string) => { if (words) push([{ text: words, ...styled(style) }]); };
    let buffer = "";
    const flush = () => { plain(buffer); buffer = ""; };
    const nested = (inner: string, extra: Style) => { const found = parse(inner, { ...style, ...extra }); push(found.runs); strays += found.strays; };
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
          flush();
          push([{ text: name, ...styled(style), value: id }]);
          at = end + 2;
          continue;
        }
      }
      if (text.startsWith("***", at)) {
        // Both readings of the rest, bold outside and italic outside; the one with fewer stray stars wins.
        const rest = (open: "**" | "*") => {
          const end = closing(text, open, at + open.length);
          if (end <= at + open.length) return null;
          const inner = parse(text.slice(at + open.length, end), { ...style, ...(open === "**" ? { strong: true as const } : { em: true as const }) });
          const after = parse(text.slice(end + open.length), style);
          return { runs: [...inner.runs, ...after.runs], strays: inner.strays + after.strays };
        };
        const bold = rest("**"), italic = rest("*");
        const best = bold && italic ? (italic.strays < bold.strays ? italic : bold) : bold ?? italic;
        if (best) {
          flush();
          push(best.runs);
          strays += best.strays;
          at = text.length;
          continue;
        }
      }
      if (text.startsWith("**", at)) {
        const end = closing(text, "**", at + 2);
        if (end > at + 2) {
          flush();
          nested(text.slice(at + 2, end), { strong: true });
          at = end + 2;
          continue;
        }
        strays += 2;
        buffer += "**";
        at += 2;
        continue;
      }
      if (char === "*") {
        const end = closing(text, "*", at + 1);
        if (end > at + 1) {
          flush();
          nested(text.slice(at + 1, end), { em: true });
          at = end + 1;
          continue;
        }
        strays++;
      } else if (char === "[" && !style.href) {
        const end = linkEnd(text, at);
        if (end > 0) {
          const close = text.lastIndexOf("](", text.lastIndexOf("(", end));
          flush();
          nested(text.slice(at + 1, close), { href: text.slice(close + 2, end - 1).trim() });
          at = end;
          continue;
        }
      }
      buffer += char;
      at++;
    }
    flush();
    const result = { runs, strays };
    memo.set(key, result);
    return result;
  };
  return parse(source, {}).runs.map(run => ({ ...run }));
}

type Parsed = { runs: Run[]; strays: number };
const styled = (style: Style): Style => ({ ...(style.strong ? { strong: true as const } : {}), ...(style.em ? { em: true as const } : {}), ...(style.href ? { href: style.href } : {}) });

const escapeMarks = (text: string) => text.replace(/[\\*[\]]|\{(?=\{)/g, c => "\\" + c);

/**
 * Runs back into typed words with marks: the field the editor shows. A value's run is written as {{its name}}, with
 * the name `nameOf` gives (the course's value names can change), or as its words when there is none.
 *
 * Neighbouring runs share their marks: a link around every run with the same address, and bold or italic opened once
 * and closed when it ends. So "*it **bold** it*" comes back as typed. Where bold and italic open together, the words
 * are written with the longer-lasting mark outside, then bold outside, then italic outside, and the first that reads
 * back as the same runs is kept.
 */
export function writeMarks(runs: Run[], nameOf?: (valueId: string) => string | undefined): string {
  const write = (outside: Outside, runs: Run[]) => {
    let out = "";
    for (let i = 0; i < runs.length;) {
      let j = i;
      while (j < runs.length && runs[j].href === runs[i].href) j++;
      const inner = writeStyled(runs.slice(i, j), outside, nameOf);
      out += runs[i].href ? `[${inner}](${runs[i].href})` : inner;
      i = j;
    }
    return out;
  };
  const first = write("lasting", runs);
  if (!runs.some(run => run.strong) || !runs.some(run => run.em)) return first;
  const values = (name: string) => runs.find(run => run.value && nameOf?.(run.value) === name)?.value;
  const readsAs = (text: string, wanted: Run[]) => sameRuns(parseMarks(text, values), wanted);
  if (readsAs(first, runs)) return first;
  for (const outside of ["strong", "em"] as const) {
    const text = write(outside, runs);
    if (readsAs(text, runs)) return text;
  }
  // Bold and italic meet in a way the marks cannot say. Rather than words that would read back with stray stars,
  // italic gives way where it touches bold: first on bold words, then everywhere.
  for (const plainer of [runs.map(run => (run.strong && run.em ? { ...run, em: undefined } : run)), runs.map(run => ({ ...run, em: undefined }))]) {
    const tidy = plainer.map(run => Object.fromEntries(Object.entries(run).filter(([, value]) => value !== undefined)) as Run);
    for (const outside of ["lasting", "strong"] as const) {
      const text = write(outside, tidy);
      if (readsAs(text, tidy)) return text;
    }
  }
  return first;
}

type Mark = "strong" | "em";
type Outside = "lasting" | Mark;
const DELIMITER: Record<Mark, string> = { strong: "**", em: "*" };

function writeStyled(runs: Run[], outside: Outside, nameOf?: (valueId: string) => string | undefined): string {
  const open: Mark[] = [];
  const has = (run: Run, mark: Mark) => Boolean(mark === "strong" ? run.strong : run.em);
  const lasts = (from: number, mark: Mark) => { let n = 0; while (from + n < runs.length && has(runs[from + n], mark)) n++; return n; };
  let out = "";
  runs.forEach((run, index) => {
    // Close from the inside out, down to the first open mark this run does not have.
    const keep = open.findIndex(mark => !has(run, mark));
    if (keep >= 0) while (open.length > keep) out += DELIMITER[open.pop()!];
    const opening = (["em", "strong"] as Mark[]).filter(mark => has(run, mark) && !open.includes(mark))
      .sort((a, b) => (outside === "lasting" ? lasts(index, b) - lasts(index, a) : (a === outside ? -1 : b === outside ? 1 : 0)));
    for (const mark of opening) { out += DELIMITER[mark]; open.push(mark); }
    const name = run.value && nameOf ? nameOf(run.value) : undefined;
    out += name ? `{{${name}}}` : escapeMarks(run.text);
  });
  while (open.length) out += DELIMITER[open.pop()!];
  return out;
}

/** Whether two lists of runs draw the same words: neighbouring runs with the same style count as one. */
export function sameRuns(a: Run[], b: Run[]): boolean {
  const flat = (runs: Run[]) => {
    const out: Run[] = [];
    for (const run of runs) {
      if (!run.text) continue;
      const last = out.at(-1);
      if (last && last.value === undefined && run.value === undefined && sameStyle(last, run)) out[out.length - 1] = { ...last, text: last.text + run.text };
      else out.push({ text: run.text, ...styled(run), ...(run.value ? { value: run.value } : {}) });
    }
    return JSON.stringify(out);
  };
  return flat(a) === flat(b);
}

/** The plain words of some runs. */
export const runsText = (runs: Run[]) => runs.map(run => run.text).join("");

/** One paragraph's runs from plain words, with no marks. */
export const plainRuns = (text: string): Run[] => [{ text }];
