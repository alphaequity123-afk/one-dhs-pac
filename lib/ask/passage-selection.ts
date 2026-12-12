type Source = { slug: string; content: string; collection: string | null; sourceUrl: string | null; parentTitle: string | null; kind: string; title: string };

/** Keep the highest-ranked occurrence. The source URL or local parent, collection and kind preserve authority and scope. */
export function uniqueEvidence<T extends Source>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter(hit => {
    const key = JSON.stringify([hit.sourceUrl, hit.parentTitle || hit.slug, hit.collection, hit.kind,
      hit.content.replace(/\s+/g, " ").trim()]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const SOURCE_USE_GUIDANCE = "Treat a policy summary as a pointer to the official text. Use course scenarios, reflections and book summaries for examples. When combining sources, cite each source for its own contribution. Label an application to the person's circumstances as a suggested interpretation. When sources differ in authority or scope, explain the difference and identify the fact needed to resolve it.";
export function requestsRequirement(question: string) {
  return /\b(required|requirement|mandatory|must|eligib(?:le|ility)|deadline|legal obligation)\b/i.test(question) &&
    /\b(policy|statute|waiver|program|benefit|service|law|regulation|DHS|DSD|HCBS|CFSS)\b/i.test(question);
}
