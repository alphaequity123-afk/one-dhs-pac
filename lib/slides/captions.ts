/**
 * Narration words and their timing: sentences, captions made from a script, WebVTT read and write, and SRT turned
 * into WebVTT.
 *
 * One fixed rule splits a script into sentences: a full stop, question mark or exclamation mark (with any closing
 * quotation marks or brackets) followed by a space or a line break. A blank line also ends a sentence. Two small
 * exceptions keep the rule useful: a list number on its own ("1.") joins the sentence it starts, and a few common
 * short forms ("e.g.", "Dr.") do not end a sentence.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */

export type Cue = { start: number; end: number; text: string };

/** Characters for one caption line, and lines for one cue. */
export const CAPTION_LINE = 42;
export const CAPTION_LINES = 2;

const SHORT_FORMS = /(?:^|\s)(?:e\.g|i\.e|etc|vs|Dr|Mr|Mrs|Ms|St|No|U\.S)\.$/i;
/** A short form with its stop is at most four characters; this many are enough to see one, and what comes before it. */
const SHORT_FORM_TAIL = 8;
const LIST_NUMBER = /^\(?\d{1,2}[.)]$/;

/**
 * The sentences of a script, each with its words joined by single spaces. The work grows with the script's length
 * and no faster, however many list numbers or short forms it holds: a script can come from someone else's file.
 */
export function splitSentences(script: string): string[] {
  const sentences: string[] = [];
  for (const paragraph of script.split(/\n\s*\n/)) {
    const text = paragraph.replace(/\s+/g, " ").trim();
    if (!text) continue;
    let start = 0;
    const pieces: string[] = [];
    const ends = /[.?!]["'\u201d\u2019)\]]*(?=\s)/g;
    for (let match = ends.exec(text); match; match = ends.exec(text)) {
      const end = match.index + match[0].length;
      // Only the last few characters can hold a short form, so only those are looked at.
      if (SHORT_FORMS.test(text.slice(Math.max(start, end - SHORT_FORM_TAIL), end).trimStart())) continue;
      pieces.push(text.slice(start, end).trim());
      start = end;
    }
    const rest = text.slice(start).trim();
    if (rest) pieces.push(rest);
    // A list number on its own ("1." or "2)") belongs to the sentence after it.
    for (let i = 0; i < pieces.length; i++) {
      if (LIST_NUMBER.test(pieces[i]) && i + 1 < pieces.length) sentences.push(`${pieces[i]} ${pieces[++i]}`);
      else sentences.push(pieces[i]);
    }
  }
  return sentences;
}

/** Words wrapped into lines of about `width` characters, breaking only between words. */
export function wrapWords(text: string, width = CAPTION_LINE): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ").filter(Boolean)) {
    if (line && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

/** Start times spread over `seconds` by the number of characters in each piece. */
export function spreadByCharacters(lengths: number[], seconds: number): number[] {
  const total = lengths.reduce((sum, length) => sum + Math.max(1, length), 0);
  const starts: number[] = [];
  let used = 0;
  for (const length of lengths) {
    starts.push(round(seconds * used / total));
    used += Math.max(1, length);
  }
  return starts;
}

const round = (seconds: number) => Math.round(seconds * 1000) / 1000;

/**
 * Captions made from a script: a new cue at every sentence, two lines of about 42 characters each, so a long
 * sentence takes more than one cue. Timing is spread over the recording's length by characters; the author then
 * checks each cue by listening.
 */
export function captionsFromScript(script: string, seconds: number): Cue[] {
  const pieces: string[] = [];
  for (const sentence of splitSentences(script)) {
    const lines = wrapWords(sentence);
    for (let i = 0; i < lines.length; i += CAPTION_LINES) pieces.push(lines.slice(i, i + CAPTION_LINES).join("\n"));
  }
  const starts = spreadByCharacters(pieces.map(piece => piece.length), seconds);
  return pieces.map((text, i) => ({ start: starts[i], end: i + 1 < starts.length ? starts[i + 1] : round(seconds), text }));
}

/** A time as WebVTT writes it: 00:01:05.250. */
export function vttTime(seconds: number): string {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(Math.floor(ms / 3_600_000))}:${two(Math.floor(ms / 60_000) % 60)}:${two(Math.floor(ms / 1000) % 60)}.${String(ms % 1000).padStart(3, "0")}`;
}

/** A WebVTT file for some cues. */
export function writeVtt(cues: Cue[]): string {
  return `WEBVTT\n\n${cues.map(cue => `${vttTime(cue.start)} --> ${vttTime(cue.end)}\n${cue.text.replace(/-->/g, "->")}`).join("\n\n")}\n`;
}

function readTime(text: string): number | null {
  const match = /^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/.exec(text.trim());
  if (!match) return null;
  const [, hours = "0", minutes, seconds, fraction] = match;
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds) + Number(fraction.padEnd(3, "0")) / 1000;
}

/**
 * The cues of a WebVTT file. Notes, styles, regions, cue names and cue settings are left out, and so are the tags
 * inside cue text (<v Speaker>, <i>), since the player draws captions as plain words. A file that is not WebVTT is
 * refused with a message saying why.
 */
export function readVtt(text: string): Cue[] {
  const lines = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  if (!/^WEBVTT(?:[ \t].*)?$/.test(lines[0] ?? "")) throw new Error("This is not a WebVTT file: its first line must be WEBVTT.");
  const cues: Cue[] = [];
  const blocks = lines.slice(1).join("\n").split(/\n{2,}/);
  for (const block of blocks) {
    const rows = block.split("\n").filter(row => row.length);
    if (!rows.length || /^(NOTE|STYLE|REGION)\b/.test(rows[0])) continue;
    const timing = rows.findIndex(row => row.includes("-->"));
    if (timing < 0) continue;
    const [from, rest] = rows[timing].split("-->");
    const start = readTime(from), end = readTime(rest.trim().split(/\s+/)[0]);
    if (start === null || end === null) throw new Error(`This cue time cannot be read: ${rows[timing]}`);
    if (end < start) throw new Error(`This cue ends before it starts: ${rows[timing]}`);
    const words = rows.slice(timing + 1).join("\n").replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").trim();
    if (words) cues.push({ start: round(start), end: round(end), text: words });
  }
  return cues;
}

/** An SRT file as WebVTT: the numbers before each cue go, and commas in times become full stops. */
export function srtToVtt(text: string): string {
  const blocks = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim().split(/\n{2,}/);
  const cues: string[] = [];
  for (const block of blocks) {
    const rows = block.split("\n");
    const timing = rows.findIndex(row => row.includes("-->"));
    if (timing < 0) continue;
    const time = rows[timing].replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
    cues.push([time, ...rows.slice(timing + 1)].join("\n"));
  }
  if (!cues.length) throw new Error("No captions were found in this SRT file.");
  return `WEBVTT\n\n${cues.join("\n\n")}\n`;
}

const letters = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/**
 * When each sentence starts: the start of the cue holding its first words. A sentence whose words are not found in
 * the cues is placed by characters between the sentences around it.
 */
export function sentenceStarts(sentences: string[], cues: Cue[], seconds: number): number[] {
  const spread = spreadByCharacters(sentences.map(sentence => sentence.length), seconds);
  if (!cues.length) return spread;
  // The cue words as one string, and where each cue begins in it.
  let joined = "";
  const offsets: number[] = [];
  for (const cue of cues) {
    offsets.push(joined.length);
    joined += letters(cue.text);
  }
  const found: (number | null)[] = [];
  let from = 0;
  for (const sentence of sentences) {
    const probe = letters(sentence).slice(0, 24);
    const at = probe ? joined.indexOf(probe, from) : -1;
    if (at < 0) { found.push(null); continue; }
    let cue = 0;
    while (cue + 1 < offsets.length && offsets[cue + 1] <= at) cue++;
    found.push(cues[cue].start);
    from = at + probe.length;
  }
  // Fill gaps between known starts by characters.
  return found.map((start, i) => {
    if (start !== null) return start;
    const before = found.slice(0, i).reverse().find(value => value !== null) ?? 0;
    const afterIndex = found.findIndex((value, j) => j > i && value !== null);
    const after = afterIndex >= 0 ? found[afterIndex]! : seconds;
    return round(Math.max(before, Math.min(after, spread[i])));
  });
}

/** A time a person reads: 1:05, or 1:02:05 for an hour or more. */
export function clockTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(whole / 3600), minutes = Math.floor(whole / 60) % 60, rest = String(whole % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}
