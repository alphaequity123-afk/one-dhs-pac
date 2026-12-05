import { createHash } from "node:crypto";
import { estimateTokens, normalizeWhitespace } from "./text.ts";

export type Passage = { ordinal: number; heading: string; content: string; contentHash: string; tokenEstimate: number };

export const CHUNK = { target: 1200, max: 1700, min: 250 };

/** Sentences, kept whole. Abbreviations like "U.S." and "Minn. Stat." stay inside their sentence. */
export function sentences(text: string): string[] {
  const protectedText = text.replace(/\b(U\.S|Minn|Stat|Dr|Mr|Ms|Mrs|St|No|vs|e\.g|i\.e|etc|Inc|Sec)\./g, m => m.replace(/\./g, "\u0000"));
  const parts = protectedText.split(/(?<=[.!?])\s+(?=["“(]?[A-Z0-9])/);
  return parts.map(p => p.replace(/\u0000/g, ".").trim()).filter(Boolean);
}

/** Paragraphs when the source has them; otherwise sentence groups. Lists and headings stay with the text that follows them. */
function blocks(text: string): string[] {
  const paras = normalizeWhitespace(text).split(/\n\s*\n|\n(?=[-•*]\s|\d+\.\s|#{1,4}\s)/).map(p => p.replace(/\n/g, " ").trim()).filter(Boolean);
  return paras.flatMap(p => (p.length > CHUNK.max ? sentences(p) : [p])).flatMap(part => {
    const pieces: string[] = [];
    // Long sentences, tables and unpunctuated transcripts must not lose their tail.
    while (part.length > CHUNK.max) {
      const space = part.lastIndexOf(" ", CHUNK.max);
      let end = space > CHUNK.max / 2 ? space : CHUNK.max;
      // Avoid separating a UTF-16 surrogate pair when a long token has no spaces.
      if (/[\uD800-\uDBFF]/.test(part[end - 1])) end--;
      pieces.push(part.slice(0, end));
      part = part.slice(end).trimStart();
    }
    if (part) pieces.push(part);
    return pieces;
  });
}

/**
 * Split a resource into passages of a few paragraphs. Each passage carries the resource title (and section, when known)
 * as its heading, so a passage found on its own still says what it belongs to. The last sentence of a passage is repeated
 * at the start of the next, so a condition that spans the boundary ("only if...", "unless...") is never cut off from its rule.
 */
export function chunkResource(input: { title: string; context?: string; body: string }): Passage[] {
  const heading = [input.context, input.title].filter(Boolean).join(" · ");
  const parts = blocks(input.body);
  const chunks: string[] = [];
  let current: string[] = [];
  let size = 0;
  for (const part of parts) {
    const piece = part;
    if (size + piece.length > CHUNK.target && size >= CHUNK.min) {
      chunks.push(current.join(" "));
      const carry = sentences(current[current.length - 1]).slice(-1)[0] ?? "";
      current = carry && carry.length < 400 ? [carry] : [];
      size = current.join(" ").length;
    }
    current.push(piece);
    size += piece.length + 1;
  }
  if (current.length) {
    const tail = current.join(" ");
    if (chunks.length && tail.length < CHUNK.min) chunks[chunks.length - 1] += " " + tail;
    else chunks.push(tail);
  }
  return chunks.filter(c => c.trim().length > 0).map((content, ordinal) => ({
    ordinal, heading, content,
    contentHash: createHash("sha256").update(heading + "\n" + content).digest("hex"),
    tokenEstimate: estimateTokens(content),
  }));
}
