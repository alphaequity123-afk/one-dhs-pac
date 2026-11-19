/**
 * Splits a reading into numbered pieces (headings, list items, sentences) so that a shorter version can be built
 * from the reading's own words. Nothing here rewrites text: every piece is an exact slice of the original.
 */

export type Piece = { id: string; block: number; kind: "heading" | "item" | "sentence"; text: string };
export type Block = { index: number; kind: "heading" | "list" | "paragraph"; pieces: Piece[] };

// Abbreviations that end with a period but do not end a sentence.
const ABBREVIATIONS = [
  "St", "Ste", "Mt", "Ft", "Dr", "Mr", "Mrs", "Ms", "Mx", "Prof", "Sr", "Jr", "Rev", "Gov", "Sen", "Rep", "Gen", "Lt", "Col", "Sgt",
  "Minn", "Wis", "Calif", "Ariz", "Mich", "Ill", "Ind", "Mass", "Penn", "Wash", "Tenn", "Fla", "Ga", "Ala", "Okla", "Colo", "Neb",
  "Ave", "Blvd", "Rd", "Hwy", "Ct", "Ln", "Pkwy", "Apt", "Bldg", "Dept", "Div", "Univ", "Assn", "Inc", "Corp", "Co", "Ltd", "Bros",
  "No", "Nos", "Vol", "Vols", "Ch", "Sec", "Secs", "Subd", "Subp", "Art", "Pt", "Pp", "Fig", "Figs", "Ed", "Eds", "Est", "Approx",
  "Jan", "Feb", "Mar", "Apr", "Jun", "Jul", "Aug", "Sep", "Sept", "Oct", "Nov", "Dec", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun",
  "vs", "etc", "al", "cf", "approx", "ca", "esp", "incl", "min", "max",
  // Legal citations: Minn. Stat. 256B.0659, Minn. R. 9505, 42 U.S.C. 1396, Laws 2023, 1st Spec. Sess.
  "Stat", "Stats", "R", "Reg", "Regs", "Supp", "Ann", "Sess", "Spec", "Cir", "Subds", "Para", "Cl",
];
const ABBREV = new Set(ABBREVIATIONS.map(a => a.toLowerCase()));

/** True when the period at `dot` (index into `text`) ends an abbreviation, initial or dotted acronym, not a sentence. */
function abbreviationAt(text: string, dot: number): boolean {
  const before = text.slice(0, dot);
  const word = /([A-Za-z.]+)$/.exec(before)?.[1] ?? "";
  if (!word) return /\d$/.test(before) && /^\d/.test(text.slice(dot + 1)); // 3.5
  if (/^([A-Za-z]\.)+[A-Za-z]$/.test(word)) return true; // U.S, e.g, i.e, a.m, Ph.D
  if (/^[A-Z]$/.test(word)) return true; // an initial: J. Smith
  return ABBREV.has(word.replace(/\./g, "").toLowerCase());
}

/** Splits one paragraph into sentences at . ! ? (plus closing quotes or brackets) followed by space and a capital, digit or quote. */
export function sentences(paragraph: string): string[] {
  const out: string[] = [];
  let start = 0;
  const re = /([.!?])(["'”’)\]]*)(\s+)(?=["'“‘(\[]?[A-Z0-9])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(paragraph))) {
    if (m[1] === "." && abbreviationAt(paragraph, m.index)) continue;
    const end = m.index + m[1].length + m[2].length;
    out.push(paragraph.slice(start, end).trim());
    start = end + m[3].length;
  }
  const rest = paragraph.slice(start).trim();
  if (rest) out.push(rest);
  return out.filter(Boolean);
}

const LIST_LINE = /^(\s*)([-*•]|\d+[.)]|[a-z][.)])\s+/;

/** The line's last real character, ignoring closing quotes and brackets: `"Ask me."` ends in a period. */
const lastMark = (line: string) => line.trim().replace(/["'”’)\]*_]+$/, "").slice(-1);
const words = (line: string) => line.trim().split(/\s+/).length;

/** A short line without closing sentence punctuation reads as a heading ("What tokenism is"); a short question line too, when text follows. */
function isHeading(block: string, next: string | undefined): boolean {
  if (block.includes("\n")) return false;
  if (/^#{1,4}\s/.test(block)) return true;
  if (LIST_LINE.test(block) || words(block) > 14) return false;
  const mark = lastMark(block);
  if (/[.:;,!]/.test(mark)) return false;
  if (mark === "?") return words(block) <= 12 && next !== undefined && !isHeadingLike(next);
  return true;
}
const isHeadingLike = (b: string) => !b.includes("\n") && words(b) <= 14 && !/[.:;,!?]/.test(lastMark(b));
/** A line inside a block that is really a heading or label over the text after it ("Dates and Calendar"). */
const isLabelLine = (line: string) => !LIST_LINE.test(line) && words(line) <= 10 && !/[.:;,!?]/.test(lastMark(line));

/**
 * Blocks are separated by blank lines. A heading or label line sitting directly on top of longer text (no blank line
 * between) is made its own block, so it is never glued to the sentence after it. Short-line cards (an address,
 * a contact entry) are left whole.
 */
function blocksOf(body: string): string[] {
  const out: string[] = [];
  for (const block of body.replace(/\r\n/g, "\n").split(/\n{2,}/).map(b => b.trim()).filter(Boolean)) {
    const lines = block.split("\n").map(l => l.trim()).filter(Boolean);
    if (lines.length < 2 || lines.every(isLabelLine)) { out.push(block); continue; }
    let current: string[] = [];
    lines.forEach((line, i) => {
      if (isLabelLine(line) && i + 1 < lines.length && !isLabelLine(lines[i + 1])) {
        if (current.length) out.push(current.join("\n"));
        out.push(line); current = [];
      } else current.push(line);
    });
    if (current.length) out.push(current.join("\n"));
  }
  return out;
}

/** The whole reading as blocks of numbered pieces. Ids are "b<block>" for a heading, "b<block>.<n>" for list items and sentences. */
export function segment(body: string): Block[] {
  const raw = blocksOf(body);
  return raw.map((text, index) => {
    if (isHeading(text, raw[index + 1])) return { index, kind: "heading", pieces: [{ id: `b${index}`, block: index, kind: "heading", text: text.replace(/^#{1,4}\s+/, "") }] };
    const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
    if (lines.length > 1 && lines.some(l => LIST_LINE.test(l))) {
      // A list, or a block of short lines such as a directory entry: each line stays whole.
      return { index, kind: "list", pieces: lines.map((l, n) => ({ id: `b${index}.${n}`, block: index, kind: "item", text: l })) };
    }
    if (lines.length > 1 && lines.every(l => l.split(/\s+/).length <= 12 && !/[.!?]$/.test(l))) {
      // Short labeled lines (an address, a contact card): kept together as one piece.
      return { index, kind: "paragraph", pieces: [{ id: `b${index}.0`, block: index, kind: "sentence", text }] };
    }
    return { index, kind: "paragraph", pieces: sentences(lines.join(" ")).map((s, n) => ({ id: `b${index}.${n}`, block: index, kind: "sentence", text: s })) };
  });
}

/**
 * Rebuilds a reading from the chosen piece ids, in the original order, from the original words.
 * A heading is shown only when the block directly under it is kept, so it never sits over unrelated text;
 * a section with nothing kept shows no heading. Lists keep their line breaks; sentences in a paragraph are joined.
 */
export function assemble(blocks: Block[], keep: Set<string>): string {
  const out: string[] = [];
  let heading: string | null = null;
  for (const b of blocks) {
    if (b.kind === "heading") { heading = b.pieces[0].text; continue; }
    const kept = b.pieces.filter(p => keep.has(p.id));
    // A heading introduces the block right under it: shown only when that block is kept, never over later text.
    const over = heading;
    heading = null;
    if (!kept.length) continue;
    if (over) out.push(over);
    out.push(b.kind === "list" ? kept.map(p => p.text).join("\n") : kept.map(p => p.text).join(" "));
  }
  return out.join("\n\n");
}

export const wordCount = (text: string) => text.trim() ? text.trim().split(/\s+/).length : 0;
