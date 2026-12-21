/** Remove model citation markers from reading/copy views; retain provenance separately. */
export function withoutInlineCitations(text: string): string {
  return text.replace(/[ \t]*\[\d+(?:\s*[,;]\s*\d+)*\]/g, "")
    .replace(/[ \t]+([,.;:!?])/g, "$1").trim();
}

/**
 * An answer as plain text, for copying, sharing and pasting into an email or a document: no citation marks and
 * no formatting syntax. Headings and emphasis become ordinary words, list items keep a plain bullet or their
 * number, and a link keeps its words followed by its address.
 */
export function plainAnswerText(text: string): string {
  return withoutInlineCitations(text).split("\n").map(line => line
    .replace(/^\s{0,3}#{1,6}\s+/, "")
    .replace(/^>\s?/, "")
    .replace(/^(\s*)[-*\u2022]\s+/, "$1\u2022 ")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, "$1 ($2)")
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/__([^_\n]+)__/g, "$1")
    .replace(/(?<![\w*])\*(?![\s*])([^*\n]+?)(?<!\s)\*(?![\w*])/g, "$1")
    .replace(/(?<![\w_])_(?![\s_])([^_\n]+?)(?<!\s)_(?![\w_])/g, "$1")
    .replace(/`([^`\n]+)`/g, "$1")
    .trimEnd(),
  ).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
