/** Remove model citation markers from reading/copy views; retain provenance separately. */
export function withoutInlineCitations(text: string): string {
  return text.replace(/[ \t]*\[\d+(?:\s*[,;]\s*\d+)*\]/g, "")
    .replace(/[ \t]+([,.;:!?])/g, "$1").trim();
}
