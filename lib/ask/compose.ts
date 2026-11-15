/** Pure prompt building and citation checking for Ask. No network, so it is fully testable. */

export type EvidencePassage = { n: number; passageId: number; slug: string; title: string; parentTitle: string | null; heading: string; content: string; sourceUrl: string | null };
export type Citation = { n: number; passageId: number; slug: string; title: string; parentTitle: string | null; excerpt: string; sourceUrl: string | null };

export const ANSWER_INSTRUCTIONS = `You answer questions for staff of the Minnesota Department of Human Services using the One DHS People, Access and Culture knowledge base.

Rules:
- Use only the numbered passages provided. Do not add facts from memory.
- Put a citation like [2] at the end of each sentence that states a fact, rule, step or example. Choose the passage that most directly supports that sentence. Add a second citation only when it supplies distinct evidence or a necessary qualification.
- Keep every condition, exception, limit and qualifier that the passage attaches to a rule ("only if", "unless", "except", "within 10 days", "when the employee requests it"). Never state a rule without its conditions.
- Keep names exact. Do not merge different organizations, programs or laws that share a name or acronym; if passages use the same name for different things, say so.
- If the passages do not answer the question, or only partly answer it, say plainly what is missing. Do not guess.
- Write colleague to colleague, respecting an experienced professional audience. Lead with a concise plain-language answer, then give the explanation and qualifications the question requires.
- Aim for grade 11 to 13 in substantive explanations and grade 8 to 10 in instructions. These are editorial guides, not reasons to add jargon, longer words, padding, or unnecessary complexity. Advanced explanations should deepen the reasoning rather than inflate the vocabulary.
- Explain why a recommended action matters when the supplied resources establish that reason. Name the relevant DHS program, office, policy, or work setting only when the evidence supports it; never invent local procedure or a Minnesota-specific finding.
- Preserve distinctions between research findings, source recommendations, and an application inferred from them. Identify an inference explicitly. Never infer an individual's beliefs, needs, communication style, or ability from membership in a group.
- Use connected paragraphs with varied sentence lengths. Use lists for steps or genuine comparisons. Avoid slogans, repeated cautions, and generic statements that add no usable explanation.
- For a focused question, usually provide two substantive paragraphs: the answer and its reasoning, then a useful application or necessary qualification. Use a short list when the user needs steps. Expand when the question or necessary qualifications require it. Stop when the question is answered; do not repeat the same advice through additional examples or a concluding summary. Avoid "In short," "In summary," "It is important," and generic headings such as "Explanation and Qualifications."
- Cite the one or two most directly supporting sources for each claim, adding more only when they provide distinct necessary evidence. Do not cite every available source merely because it mentions the topic.
- Do not mention "passages" or "the knowledge base"; refer to the resources by name only when helpful.`;

export function evidenceBlock(passages: EvidencePassage[]): string {
  return passages.map(p => `[${p.n}] ${p.parentTitle ? `${p.parentTitle} › ` : ""}${p.title}${p.heading && !p.heading.endsWith(p.title) ? ` (${p.heading})` : ""}\n${p.content}`).join("\n\n");
}

export function answerInput(question: string, passages: EvidencePassage[], history: Array<{ question: string; answer: string }> = []): string {
  const earlier = history.slice(-3).map(turn => `Earlier question: ${turn.question}\nEarlier answer: ${turn.answer.slice(0, 1200)}`).join("\n\n");
  return `${earlier ? `${earlier}\n\n` : ""}Passages:\n\n${evidenceBlock(passages)}\n\nQuestion: ${question}`;
}

export const RERANK_INSTRUCTIONS = `You judge which passages help answer a staff member's question. For each passage id, give a relevance score: 3 = directly answers it, 2 = clearly useful, 1 = loosely related, 0 = not useful. Reply with JSON only: {"scores": {"<id>": <score>, ...}}.`;

export function rerankInput(question: string, candidates: Array<{ id: number; title: string; content: string }>): string {
  // The Responses API requires the word "json" in the input itself (not only the instructions) for json_object output.
  return `Question: ${question}\n\n` + candidates.map(c => `id ${c.id} | ${c.title}\n${c.content.slice(0, 700)}`).join("\n\n")
    + `\n\nReply in JSON: {"scores": {"<id>": <score>}} for every id above.`;
}

export function parseRerank(text: string): Map<number, number> {
  const scores = new Map<number, number>();
  try {
    const parsed = JSON.parse(text) as { scores?: Record<string, unknown> };
    for (const [id, value] of Object.entries(parsed.scores ?? {})) {
      const score = Number(value);
      if (Number.isFinite(score)) scores.set(Number(id), Math.max(0, Math.min(3, score)));
    }
  } catch { /* an unreadable rerank keeps the search order */ }
  return scores;
}

/** Order by the reranker's judgment, keeping search order for ties and for anything it did not score. */
export function applyRerank<T extends { passageId: number }>(candidates: T[], scores: Map<number, number>, keep: number): T[] {
  if (!scores.size) return candidates.slice(0, keep);
  return candidates
    .map((c, i) => ({ c, i, s: scores.get(c.passageId) ?? 1 }))
    .filter(row => row.s >= 1)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, keep)
    .map(row => row.c);
}

/**
 * Keep only citations that point at a passage the writer was given, renumber them in order of first use,
 * and report sentences that state something without any citation.
 */
export function checkCitations(answer: string, passages: EvidencePassage[]): { text: string; citations: Citation[]; uncitedSentences: number; invalidRefs: number } {
  const byN = new Map(passages.map(p => [p.n, p]));
  const order = new Map<number, number>();
  let invalidRefs = 0;
  const text = answer.replace(/\[(\d+)\]/g, (_, raw: string) => {
    const n = Number(raw);
    if (!byN.has(n)) { invalidRefs++; return ""; }
    if (!order.has(n)) order.set(n, order.size + 1);
    return `[${order.get(n)}]`;
  }).replace(/[ \t]+([.,;:])/g, "$1").trim();
  const citations = [...order].map(([n, renumbered]) => {
    const p = byN.get(n)!;
    return { n: renumbered, passageId: p.passageId, slug: p.slug, title: p.title, parentTitle: p.parentTitle, excerpt: excerpt(p.content), sourceUrl: p.sourceUrl };
  });
  const uncitedSentences = text.split(/(?<=[.!?])\s+/).filter(s => s.length > 60 && !/\[\d+\]/.test(s) && !/\b(could not|did not|cannot|can.t) find|not (covered|found|available|addressed)|(do|does|did)(n.t| not) (say|cover|address|explain|mention)/i.test(s)).length;
  return { text, citations, uncitedSentences, invalidRefs };
}

export function excerpt(content: string, max = 320): string {
  if (content.length <= max) return content;
  const cut = content.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(". ") + 1, cut.lastIndexOf(" "))).trim() + " …";
}
