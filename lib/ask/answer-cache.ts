import "server-only";
import { createHash } from "node:crypto";
import { sql } from "@/lib/db";
import { currentUnit } from "@/lib/unit";
import type { Citation } from "./compose";
import type { RelatedResource } from "./retrieve";

/**
 * Answers to repeated questions.
 *
 * Staff questions overlap heavily — the same handful of questions about
 * accommodation, equity and the settings rule arrive again and again — and
 * every repeat was paying for the whole pipeline: an embedding, retrieval,
 * a rerank where enabled, and the answer itself. A reused answer costs one
 * indexed lookup.
 *
 * The rules are deliberately narrow, because a wrong reuse is worse than a
 * slow answer:
 *
 *   - first turn only; a follow-up depends on what came before it
 *   - no attachment and no on-screen context; both make the answer personal
 *   - library evidence only; anything from the web or from research can go
 *     stale between one asking and the next
 *   - only an answer that actually answered
 *
 * Reuse is exact rather than approximate. Matching questions by nearest
 * neighbour would catch more paraphrases, but it would also eventually
 * hand someone the answer to a question they did not ask, and that is not
 * a trade worth making here.
 */

export type CachedAnswer = {
  answer: string;
  citations: Citation[];
  related: RelatedResource[];
  followUps: string[];
};

export type CacheIdentity = {
  question: string;
  family: string | null;
  area: string | null;
  leadershipModule?: string;
  learningTopic?: string;
  spoken?: boolean;
};

/** Off unless ASK_ANSWER_CACHE is set to "on". */
export const answerCacheEnabled = () => (process.env.ASK_ANSWER_CACHE ?? "off").toLowerCase() === "on";

/** How long a row may live even while the library is unchanged. */
const MAX_AGE_HOURS = () => {
  const given = Number(process.env.ASK_ANSWER_CACHE_HOURS ?? 24);
  return Number.isFinite(given) && given > 0 ? Math.min(168, given) : 24;
};

/** Spacing, case and trailing punctuation should not make a question new. */
export function normalizeQuestion(question: string): string {
  return question
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .replace(/[?!.\s]+$/, "")
    .trim();
}

/** Everything that would change the answer belongs in the key. */
export function cacheKey(identity: CacheIdentity, unitId: string = currentUnit().id): string {
  const parts = [
    normalizeQuestion(identity.question),
    unitId,
    identity.family ?? "",
    identity.area ?? "",
    identity.leadershipModule ?? "",
    identity.learningTopic ?? "",
    identity.spoken ? "spoken" : "written",
  ];
  return createHash("sha256").update(parts.join("\u0000")).digest("hex");
}

/**
 * When the library last changed. Read at most once a minute per instance:
 * the query is small, but it would otherwise run on every question.
 */
let stamp: { at: number; value: string | null } = { at: 0, value: null };
export async function corpusStamp(): Promise<string | null> {
  if (Date.now() - stamp.at < 60_000) return stamp.value;
  try {
    const rows = await sql()<Array<{ stamp: string | null }>>`
      select max(updated_at)::text as stamp from resources where status = 'published'`;
    stamp = { at: Date.now(), value: rows[0]?.stamp ?? null };
  } catch (error) {
    // Never let the cache break answering.
    console.error("answer cache: corpus stamp unavailable", error instanceof Error ? error.message : error);
    stamp = { at: Date.now(), value: null };
  }
  return stamp.value;
}

/** For tests, and for a deployment that wants the next question to re-read. */
export function resetCorpusStamp() { stamp = { at: 0, value: null }; }

/** Decide, before the work starts, whether this question may be served from or written to the cache. */
export function cacheable(input: {
  historyLength: number;
  hasAttachment: boolean;
  hasScreen: boolean;
}): boolean {
  return answerCacheEnabled() && input.historyLength === 0 && !input.hasAttachment && !input.hasScreen;
}

export async function readCachedAnswer(key: string): Promise<CachedAnswer | null> {
  try {
    const current = await corpusStamp();
    const rows = await sql()<Array<CachedAnswer & { corpus_stamp: string | null }>>`
      select answer, citations, related, follow_ups as "followUps", corpus_stamp::text as corpus_stamp
      from ask_answer_cache
      where key = ${key}
        and created_at > now() - make_interval(hours => ${MAX_AGE_HOURS()})`;
    const row = rows[0];
    if (!row) return null;
    // The library moved on since this answer was written.
    if ((row.corpus_stamp ?? null) !== current) return null;
    void sql()`update ask_answer_cache set hits = hits + 1, last_hit_at = now() where key = ${key}`
      .catch(() => {});
    return { answer: row.answer, citations: row.citations, related: row.related, followUps: row.followUps };
  } catch (error) {
    console.error("answer cache: read failed", error instanceof Error ? error.message : error);
    return null;
  }
}

export async function writeCachedAnswer(key: string, question: string, result: CachedAnswer): Promise<void> {
  try {
    const current = await corpusStamp();
    await sql()`
      insert into ask_answer_cache (key, unit, question, answer, citations, related, follow_ups, corpus_stamp)
      values (${key}, ${currentUnit().id}, ${question}, ${result.answer},
              ${JSON.stringify(result.citations)}::jsonb, ${JSON.stringify(result.related)}::jsonb,
              ${JSON.stringify(result.followUps)}::jsonb, ${current})
      on conflict (key) do update set
        answer = excluded.answer, citations = excluded.citations, related = excluded.related,
        follow_ups = excluded.follow_ups, corpus_stamp = excluded.corpus_stamp,
        created_at = now(), hits = 0, last_hit_at = null`;
  } catch (error) {
    // A cache that cannot be written is not a failed answer.
    console.error("answer cache: write failed", error instanceof Error ? error.message : error);
  }
}
