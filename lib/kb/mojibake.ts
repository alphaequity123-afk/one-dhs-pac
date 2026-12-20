/**
 * Text that was saved as UTF-8 and then read as Windows-1252 shows three stray characters (a-circumflex,
 * euro sign, trademark sign) where an apostrophe belongs, two where an accented letter belongs, and so on.
 * These functions find those runs and put the intended characters back.
 * A run is only replaced when its bytes are valid UTF-8, so ordinary text is never changed.
 * Plain functions with no server imports, so the build, the scripts and the tests can share them.
 */

/** Windows-1252 characters for bytes 0x80 to 0x9F (the bytes that differ from Latin-1). */
const CP1252: Record<string, number> = {
  "\u20AC": 0x80, "\u201A": 0x82, "\u0192": 0x83, "\u201E": 0x84, "\u2026": 0x85, "\u2020": 0x86, "\u2021": 0x87, "\u02C6": 0x88, "\u2030": 0x89, "\u0160": 0x8a,
  "\u2039": 0x8b, "\u0152": 0x8c, "\u017D": 0x8e, "\u2018": 0x91, "\u2019": 0x92, "\u201C": 0x93, "\u201D": 0x94, "\u2022": 0x95, "\u2013": 0x96, "\u2014": 0x97,
  "\u02DC": 0x98, "\u2122": 0x99, "\u0161": 0x9a, "\u203A": 0x9b, "\u0153": 0x9c, "\u017E": 0x9e, "\u0178": 0x9f,
};
const CONTINUATION = "[\\u0080-\\u00BF\\u20AC\\u201A\\u0192\\u201E\\u2026\\u2020\\u2021\\u02C6\\u2030\\u0160\\u2039\\u0152\\u017D\\u2018\\u2019\\u201C\\u201D\\u2022\\u2013\\u2014\\u02DC\\u2122\\u0161\\u203A\\u0153\\u017E\\u0178]";
/** A two-byte lead (Â, Ã) with one continuation, or a three-byte lead (â, ï) with two. */
const RUN = new RegExp(`[\\u00C2\\u00C3]${CONTINUATION}|[\\u00E2\\u00EF]${CONTINUATION}{2}`, "g");
const decoder = new TextDecoder("utf-8", { fatal: true });

function decoded(run: string): string | null {
  const bytes = Uint8Array.from([...run].map(character => CP1252[character] ?? character.charCodeAt(0)));
  try { return decoder.decode(bytes); } catch { return null; }
}

/** Every wrongly decoded run in the text, in order. Also reports the replacement character (U+FFFD). */
export function mojibakeRuns(text: string): string[] {
  const runs = (text.match(RUN) ?? []).filter(run => decoded(run) !== null);
  return text.includes("\uFFFD") ? [...runs, "\uFFFD"] : runs;
}

/** The text with each wrongly decoded run replaced by the character it stands for. */
export function repairMojibake(text: string): string {
  return text.replace(RUN, run => decoded(run) ?? run);
}
