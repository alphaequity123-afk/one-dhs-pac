import "server-only";
import { sql } from "@/lib/db";
import { MODELS, aiConfigured, respond } from "./openai";
import { retrieve, type RetrievedPassage } from "./retrieve";
import { ANSWER_INSTRUCTIONS, GENERAL_ANSWER_INSTRUCTIONS, RERANK_INSTRUCTIONS, answerFromPassages, answerInput, applyRerank, checkCitations, parseRerank, rerankInput, type Citation, type EvidencePassage } from "./compose";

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
  // A search problem must not stop the answer: with nothing found, the question is answered from general knowledge.
  const passages: RetrievedPassage[] = await retrieve(searchQuestion, { limit: 40 }).then(found => found.passages, error => { console.error("search failed; answering without the library", error); return []; });
  mark("search_ms", t);
  // A person who asks always gets an answer in words. With nothing in the library, the answer comes from general knowledge.
  if (!passages.length) {
    t = Date.now();
    const general = await write(GENERAL_ANSWER_INSTRUCTIONS, answerInput(question, [], history));
    mark("answer_ms", t);
    return finish(question, { answer: general, citations: [], outcome: "answered", timings, retrieved: 0 }, started, []);
  }
  const fromLibrary = (found: RetrievedPassage[]) => answerFromPassages(found.slice(0, 3).map((p, i) => ({ n: i + 1, passageId: p.passageId, slug: p.slug, title: p.title, parentTitle: p.parentTitle, heading: p.heading, content: p.content, sourceUrl: p.sourceUrl })));
  if (!aiConfigured()) {
    const library = fromLibrary(passages);
    return finish(question, { answer: library.text, citations: library.citations, outcome: "answered", timings, retrieved: passages.length }, started, passages);
  }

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
  let draft: string;
  try { draft = await write(ANSWER_INSTRUCTIONS, answerInput(question, evidence, history)); }
  catch (error) {
    // Writing failed after every attempt: give what the library itself says rather than a notice.
    console.error("answer writing failed; answering from the library text", error);
    mark("answer_ms", t);
    const library = fromLibrary(chosen);
    if (!library.text) throw error;
    return finish(question, { answer: library.text, citations: library.citations, outcome: "answered", timings, retrieved: passages.length }, started, passages);
  }
  mark("answer_ms", t);
  const checked = checkCitations(draft, evidence);
  timings.uncited_sentences = checked.uncitedSentences;
  timings.invalid_refs = checked.invalidRefs;
  return finish(question, { answer: checked.text, citations: checked.citations, outcome: "answered", timings, retrieved: passages.length }, started, passages);
}

/** Write the answer, trying again and then a second model before giving up. */
async function write(instructions: string, input: string): Promise<string> {
  const attempts = [MODELS.answer(), MODELS.answer(), MODELS.rerank()];
  let last: unknown;
  for (const model of attempts) {
    try {
      const text = (await respond({ model, instructions, input, timeoutMs: 60_000 })).trim();
      if (text) return text;
      last = new Error("empty answer");
    } catch (error) { last = error; }
  }
  throw last instanceof Error ? last : new Error("answer writing failed");
}

async function finish(question: string, result: AskResult, started: number, retrieved: RetrievedPassage[]): Promise<AskResult> {
  result.timings.total_ms = Date.now() - started;
  try {
    await sql()`insert into ask_log (question, answer, citations, retrieved, timings, outcome)
      values (${question}, ${result.answer}, ${sql().json(result.citations as never)}, ${sql().json(retrieved.slice(0, 20).map(p => ({ id: p.passageId, title: p.title, score: p.score, k: p.keywordRank, s: p.semanticRank })) as never)}, ${sql().json(result.timings)}, ${result.outcome})`;
  } catch (error) { console.error("ask log write failed", error); }
  return result;
}
