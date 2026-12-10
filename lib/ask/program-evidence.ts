type Candidate = { passageId: number; title: string; parentTitle: string | null; content: string; sourceUrl: string | null };

export function asksForProgramSource(question: string) {
  return /^(?:which|what) (?:official |program )?(?:source|manual|document) (?:can|should|could) I (?:check|consult|read|open|review)\b/i.test(question.trim());
}

function words(text: string) {
  return " " + text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() + " ";
}

/** A named program adds a source to inspect. A name match alone never establishes a rule. */
export function programReading<T extends Candidate>(program: string, candidates: T[]): T | undefined {
  const terms = [program.replace(/\s*\([^)]*\)\s*$/, ""), /\(([^)]+)\)$/.exec(program)?.[1]].filter((s): s is string => !!s && s.trim().length >= 2);
  const matches = (text: string) => terms.some(s => words(text).includes(words(s)));
  const eligible = candidates.filter(p => {
    if (!p.sourceUrl) return false;
    try {
      const host = new URL(p.sourceUrl).hostname.toLowerCase();
      return (host.endsWith(".gov") || host.endsWith(".state.mn.us")) && (matches(p.title + " " + (p.parentTitle ?? "")) || matches(p.content));
    } catch { return false; }
  });
  return eligible.find(p => matches(p.title + " " + (p.parentTitle ?? ""))) ?? eligible[0];
}
