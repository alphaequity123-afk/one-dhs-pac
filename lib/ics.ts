/**
 * Line folding for calendar (.ics) files, shared by the Culture Calendar and the Practice Companion.
 * The format limits a line to 75 octets, not 75 characters, and a fold must never fall inside a
 * character: a letter with a tone mark or an emoji takes two to four octets and would be destroyed.
 * Each continuation line starts with one space, which counts toward its 75 octets.
 */
const encoder = new TextEncoder();

export function foldIcsLine(line: string, limit = 75): string {
  const parts: string[] = [];
  let current = "", size = 0;
  // Iterating a string by code point keeps surrogate pairs (emoji) whole.
  for (const character of line) {
    const octets = encoder.encode(character).length;
    if (size + octets > limit) { parts.push(current); current = " "; size = 1; }
    current += character; size += octets;
  }
  parts.push(current);
  return parts.join("\r\n");
}

/** Undo folding, as a calendar program does when it reads the file. */
export function unfoldIcs(text: string): string {
  return text.replace(/\r\n[ \t]/g, "");
}
