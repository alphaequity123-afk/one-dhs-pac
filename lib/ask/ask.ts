import "server-only";
import { sql } from "@/lib/db";
import { MODELS, aiConfigured, respond } from "./openai";
import { retrieve, type RetrievedPassage } from "./retrieve";
import { ANSWER_INSTRUCTIONS, RERANK_INSTRUCTIONS, answerInput, applyRerank, checkCitations, parseRerank, rerankInput, type Citation, type EvidencePassage } from "./compose";

export type AskResult = {
  answer: string;
  citations: Citation[];
  outcome: "answered" | "no_evidence" | "unavailable";
  timings: Record<string, number>;
  retrieved: number;
};

const EVIDENCE_COUNT = 8;
const RERANK_POOL = 30;

export async function ask(question: string, history: Array<{ question: string; answer: string }> = []): Promise<AskResult> {
  const timings: Record<string, number> = {};
  const started = Date.now();
  const mark = (name: string, from: number) => { timings[name] = Date.now() - from; };
  const searchQuestion = history.length ? `${history.slice(-1)[0].question} ${question}` : question;

  let t = Date.now();
  const { passages } = await retrieve(searchQuestion, { limit: 40 });
  mark("search_ms", t);
  if (!passages.length) return finish(question, { answer: "I couldn't find anything in One DHS People, Access and Culture that covers this. Try different words, or browse the Library.", citations: [], outcome: "no_evidence", timings, retrieved: 0 }, started, []);
  if (!aiConfigured()) return finish(question, { answer: "Ask can't write answers right now. The most relevant resources are listed below.", citations: passages.slice(0, 5).map((p, i) => ({ n: i + 1, passageId: p.passageId, slug: p.slug, title: p.title, parentTitle: p.parentTitle, excerpt: p.content.slice(0, 300), sourceUrl: p.sourceUrl })), outcome: "unavailable", timings, retrieved: passages.length }, started, passages);

  t = Date.now();
  let chosen = passages.slice(0, EVIDENCE_COUNT);
  try {
    const pool = passages.slice(0, RERANK_POOL);
    const scores = parseRerank(await respond({ model: MODELS.rerank(), instructions: RERANK_INSTRUCTIONS, input: rerankInput(question, pool.map(p => ({ id: p.passageId, title: p.parentTitle ? `${p.parentTitle} › ${p.title}` : p.title, content: p.content }))), json: true, timeoutMs: 20_000 }));
    chosen = applyRerank(pool, scores, EVIDENCE_COUNT);
    if (!chosen.length) chosen = passages.slice(0, 3);
  } catch (error) { console.error("rerank failed; using search order", error); }
  mark("rerank_ms", t);

  const evidence: EvidencePassage[] = chosen.map((p, i) => ({ n: i + 1, passageId: p.passageId, slug: p.slug, title: p.title, parentTitle: p.parentTitle, heading: p.heading, content: p.content, sourceUrl: p.sourceUrl }));
  t = Date.now();
  const draft = await respond({ model: MODELS.answer(), instructions: ANSWER_INSTRUCTIONS, input: answerInput(question, evidence, history), timeoutMs: 60_000 });
  mark("answer_ms", t);
  const checked = checkCitations(draft, evidence);
  timings.uncited_sentences = checked.uncitedSentences;
  timings.invalid_refs = checked.invalidRefs;
  return finish(question, { answer: checked.text, citations: checked.citations, outcome: "answered", timings, retrieved: passages.length }, started, passages);
}

async function finish(question: string, result: AskResult, started: number, retrieved: RetrievedPassage[]): Promise<AskResult> {
  result.timings.total_ms = Date.now() - started;
  try {
    await sql()`insert into ask_log (question, answer, citations, retrieved, timings, outcome)
      values (${question}, ${result.answer}, ${sql().json(result.citations as never)}, ${sql().json(retrieved.slice(0, 20).map(p => ({ id: p.passageId, title: p.title, score: p.score, k: p.keywordRank, s: p.semanticRank })) as never)}, ${sql().json(result.timings)}, ${result.outcome})`;
  } catch (error) { console.error("ask log write failed", error); }
  return result;
}
