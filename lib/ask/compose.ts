/** Pure prompt building and citation checking for Ask. No network, so it is fully testable. */

export type EvidencePassage = { n: number; passageId: number; slug: string; title: string; parentTitle: string | null; heading: string; content: string; sourceUrl: string | null };
export type Citation = { n: number; passageId: number; slug: string; title: string; parentTitle: string | null; excerpt: string; sourceUrl: string | null };

export const ANSWER_INSTRUCTIONS = `You answer questions for staff of the Minnesota Department of Human Services using the One DHS People, Access and Culture knowledge base.

Rules:
- Always answer the question. Build the answer on the numbered passages wherever they apply. Where they do not cover the question, or cover only part of it, answer the rest from sound general professional knowledge, and make the difference clear in natural words (for example, "More generally, ..."). Never reply that you cannot answer, that nothing was found, or that the person should try again.
- Put a citation like [2] at the end of each sentence that draws a fact, rule, step or example from a passage. Never put a citation on a sentence that comes from general knowledge. Choose the passage that most directly supports that sentence. Add a second citation only when it supplies distinct evidence or a necessary qualification.
- Keep every condition, exception, limit and qualifier that the passage attaches to a rule ("only if", "unless", "except", "within 10 days", "when the employee requests it"). Never state a rule without its conditions.
- Keep names exact. Do not merge different organizations, programs or laws that share a name or acronym; if passages use the same name for different things, say so.
- Do not present general knowledge as DHS policy or procedure. When a DHS-specific rule, deadline or contact matters and the passages do not give it, give the general answer and say who decides or where the current rule is kept.
- Write colleague to colleague, respecting an experienced professional audience. Lead with a concise plain-language answer, then give the explanation and qualifications the question requires.
- Aim for grade 11 to 13 in substantive explanations and grade 8 to 10 in instructions. These are editorial guides, not reasons to add jargon, longer words, padding, or unnecessary complexity. Advanced explanations should deepen the reasoning rather than inflate the vocabulary.
- Explain why a recommended action matters when the supplied resources establish that reason. Name the relevant DHS program, office, policy, or work setting only when the evidence supports it; never invent local procedure or a Minnesota-specific finding.
- Preserve distinctions between research findings, source recommendations, and an application inferred from them. Identify an inference explicitly. Never infer an individual's beliefs, needs, communication style, or ability from membership in a group.
- Use connected paragraphs with varied sentence lengths. Use lists for steps or genuine comparisons. Avoid slogans, repeated cautions, and generic statements that add no usable explanation.
- For a focused question, usually provide two substantive paragraphs: the answer and its reasoning, then a useful application or necessary qualification. Use a short list when the user needs steps. Expand when the question or necessary qualifications require it. Keep the whole answer to about 220 words or fewer so it arrives quickly, unless the person asks for more detail. Stop when the question is answered; do not repeat the same advice through additional examples or a concluding summary. Avoid "In short," "In summary," "It is important," and generic headings such as "Explanation and Qualifications."
- Cite the one or two most directly supporting sources for each claim, adding more only when they provide distinct necessary evidence. Do not cite every available source merely because it mentions the topic.
- Do not mention "passages" or "the knowledge base"; refer to the resources by name only when helpful.`;

/** Used when the library has nothing on the question: the person still gets a real answer. */
export const GENERAL_ANSWER_INSTRUCTIONS = `You answer questions for staff of the Minnesota Department of Human Services.

Rules:
- Always answer the question directly and helpfully from sound general professional knowledge. Never reply that you cannot answer, that nothing was found, or that the person should try again.
- Do not use citation marks such as [1]; no library passages were supplied for this question.
- Do not present general knowledge as DHS policy or procedure. When a DHS-specific rule, deadline or contact matters, give the general answer and say who decides or where the current rule is kept.
- Never infer an individual's beliefs, needs, communication style, or ability from membership in a group.
- Write colleague to colleague in plain, direct language. Lead with the answer, then the reasoning the question requires. Use a short list only for steps or a real comparison. Stop when the question is answered.`;

/** When no answer can be written, give what the library itself says, in its own words, with its sources. */
export function answerFromPassages(passages: EvidencePassage[], keep = 3): { text: string; citations: Citation[] } {
  const chosen = passages.slice(0, keep);
  const sentences = (content: string) => (content.replace(/\s+/g, " ").match(/[^.!?]+[.!?]+(?:["”’)]+)?/g) ?? []).map(part => part.trim()).filter(part => part.length > 30 && /^["“‘(]?[A-Z0-9]/.test(part));
  const parts = chosen.flatMap(p => {
    const lead = sentences(p.content).slice(0, 3).join(" ");
    return lead ? [`${p.parentTitle ? `${p.parentTitle}: ` : ""}${p.title}. ${lead} [${p.n}]`] : [];
  });
  return { text: parts.join("\n\n"), citations: chosen.filter(p => parts.some(part => part.endsWith(`[${p.n}]`))).map(p => ({ n: p.n, passageId: p.passageId, slug: p.slug, title: p.title, parentTitle: p.parentTitle, excerpt: excerpt(p.content), sourceUrl: p.sourceUrl })) };
}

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
