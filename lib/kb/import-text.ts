import { normalizeWhitespace, stripInternalIds } from "./text.ts";

/** Convert exported instructional HTML to inert, readable paragraphs before indexing. */
export function readableImportBody(source: string, extraIds: string[] = []): string {
  let text = source.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");
  text = text.replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_match, href: string, label: string) => {
    const name = label.replace(/<[^>]*>/g, "").trim();
    return /^(?:https?:\/\/|\/(?!\/))/.test(href) ? `${name} (${href})` : name;
  });
  text = text.replace(/<li\b[^>]*>/gi, "\n• ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?(?:p|div|section|article|h[1-6]|ul|ol|blockquote|table|tr)\b[^>]*>/gi, "\n\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp);/g, entity => ({ "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'", "&nbsp;": " " })[entity]!)
    .replace(/&#(x[\da-f]+|\d+);/gi, (_match, number: string) => { const value = number.startsWith("x") ? parseInt(number.slice(1), 16) : Number(number); return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : ""; });
  // Exported image locations are presentation metadata, not instructional prose.
  text = text.replace(/(^|[\s(])\/images\/[^\s<>()]+/g, "$1 ");
  // Protect source and related-course URLs while removing stray internal identifiers.
  const urls: string[] = [];
  text = text.replace(/https?:\/\/[^\s<>()]+|\/(?:courses|c|r|learn|community|media)\/[^\s<>()]+/g, url => `URLPLACEHOLDER${urls.push(url) - 1}END`);
  text = stripInternalIds(text, extraIds);
  text = text.replace(/URLPLACEHOLDER(\d+)END/g, (_match, index: string) => urls[Number(index)]);
  return normalizeWhitespace(text);
}

/**
 * The legacy export ended a staff-written record's text with its search keywords (the record's tags, joined by
 * spaces) and, for a community brief, its language names. Those are search metadata, not prose, so a reader
 * must never see them. Only a run that sits at the very end of the text and matches the record's own tags is
 * removed; a short tail of plain words after it (the language names) goes with it.
 */
export function withoutTrailingSearchKeywords(text: string, tags: readonly string[] = []): string {
  const keywords = tags.map(tag => tag.trim()).filter(Boolean).join(" ");
  if (tags.length < 2 || !keywords) return text;
  const trimmed = text.trimEnd();
  const at = trimmed.lastIndexOf(keywords);
  if (at < 1 || !/\s/.test(trimmed[at - 1])) return text;
  const tail = trimmed.slice(at + keywords.length);
  if (tail.length > 80 || !/^(?:\s+[\p{L}][\p{L}'’-]*)*$/u.test(tail)) return text;
  return trimmed.slice(0, at).trimEnd();
}
