import "server-only";
import { z } from "zod";
import { isSafeResearchQuery } from "./search-policy";
import { failureCode, failureStatus, searched, type Searched, type SearchStatus } from "./search-status";

/**
 * Published research for Ask, from OpenAlex (https://openalex.org), an open index of scholarly work.
 * The owner asked for Google Scholar; Scholar has no API, so OpenAlex is the agreed source (2026-12-04).
 * Only a few topic words are sent, never the question itself. Nothing is stored beyond a short-lived cache in memory.
 * ASK_RESEARCH=off turns it off. See docs/ASK-RESEARCH-SOURCES.md for the limits this is written to.
 */
/** The studies found, with how the search went (`status`), so "no studies matched" can be told from "OpenAlex could not be reached". */
export type ResearchResult = Searched<ResearchWork>;
export type ResearchWork = { id: string; title: string; authors: string[]; year: number | null; source: string | null; type: string | null; doi: string | null; url: string; openAccessUrl: string | null; citedBy: number; abstract: string };

type Env = Record<string, string | undefined>;
export type ResearchDeps = { fetch?: typeof fetch; now?: () => number; env?: Env; timeoutMs?: number; sleep?: (ms: number) => Promise<void> };

export const researchEnabled = (env: Env = process.env) => (env.ASK_RESEARCH ?? "on").toLowerCase() !== "off";

const ENDPOINT = "https://api.openalex.org/works";
const FIELDS = "id,doi,display_name,publication_year,type,cited_by_count,authorships,primary_location,open_access,abstract_inverted_index";
const MAX_WORKS = 4;
const REQUESTED = 20;
const MAX_ABSTRACT_CHARS = 1800;
const MAX_ABSTRACT_WORDS = 600;
const CACHE_MS = 15 * 60_000;
const CACHE_ENTRIES = 200;
/** A search costs $0.001. Without a key OpenAlex allows $0.10 a day (100 searches); a free key allows $1 (1,000). These leave a margin. */
const DAILY_SEARCHES = { withoutKey: 80, withKey: 800 };

const Work = z.object({
  id: z.string().regex(/^https:\/\/openalex\.org\/W\d+$/),
  doi: z.string().nullish(),
  display_name: z.string().nullish(),
  publication_year: z.number().int().nullish(),
  type: z.string().nullish(),
  cited_by_count: z.number().int().nonnegative().nullish(),
  authorships: z.array(z.object({ author: z.object({ display_name: z.string().nullish() }).nullish() })).nullish(),
  primary_location: z.object({ source: z.object({ display_name: z.string().nullish() }).nullish() }).nullish(),
  open_access: z.object({ is_oa: z.boolean().nullish(), oa_url: z.string().nullish() }).nullish(),
  abstract_inverted_index: z.record(z.string(), z.array(z.number().int().nonnegative())).nullish(),
});
const Reply = z.object({ results: z.array(z.unknown()) });

const state = { day: "", used: 0, spentUntil: 0, cache: new Map<string, { at: number; works: ResearchWork[] }>() };
/** For tests: forget the day's count and the cache. */
export function resetResearchState() { state.day = ""; state.used = 0; state.spentUntil = 0; state.cache.clear(); }

const plain = (text: string, max: number) => text.replace(/<[^>]{0,80}>/g, "").replace(/\s+/g, " ").trim().slice(0, max);
const httpsUrl = (href: string | null | undefined) => { try { const url = new URL(href ?? ""); return url.protocol === "https:" && !url.username && !url.password ? url.href : null; } catch { return null; } };

/** OpenAlex stores an abstract as each word with the positions where it appears. This puts the words back in order. */
export function abstractFrom(index: Record<string, number[]> | null | undefined): string {
  if (!index) return "";
  const words: string[] = [];
  for (const [word, positions] of Object.entries(index)) for (const at of positions) if (at < MAX_ABSTRACT_WORDS) words[at] = word;
  const text = plain(words.filter(Boolean).join(" "), MAX_ABSTRACT_CHARS + 200).replace(/^abstract\s*[:.]?\s*/i, "");
  if (text.length <= MAX_ABSTRACT_CHARS) return text;
  const cut = text.slice(0, MAX_ABSTRACT_CHARS);
  return cut.slice(0, Math.max(cut.lastIndexOf(". ") + 1, cut.lastIndexOf(" "))).trim() + " …";
}

/** One validated record in the few fields a citation needs, or null when it cannot be cited. */
export function researchWork(raw: unknown): ResearchWork | null {
  const parsed = Work.safeParse(raw);
  if (!parsed.success) return null;
  const work = parsed.data;
  const title = plain(work.display_name ?? "", 300);
  if (!title) return null;
  const doi = /^https:\/\/doi\.org\/10\.\d{4,9}\/\S+$/i.test(work.doi ?? "") ? httpsUrl(work.doi) : null;
  const authors = (work.authorships ?? []).map(a => plain(a.author?.display_name ?? "", 80)).filter(Boolean).slice(0, 12);
  const source = plain(work.primary_location?.source?.display_name ?? "", 160) || null;
  const year = work.publication_year && work.publication_year >= 1800 && work.publication_year <= 2100 ? work.publication_year : null;
  return { id: work.id, title, authors, year, source, type: work.type ? plain(work.type, 40) : null, doi, url: doi ?? work.id, openAccessUrl: work.open_access?.is_oa ? httpsUrl(work.open_access.oa_url) : null, citedBy: work.cited_by_count ?? 0, abstract: abstractFrom(work.abstract_inverted_index) };
}

/**
 * OpenAlex returns the closest text matches first, which often puts a little-cited paper ahead of the work a field
 * relies on. Among the matches, a paper many others cite moves up; a close match still outranks a distant one.
 */
function established(works: ResearchWork[]): ResearchWork[] {
  return works.map((work, i) => ({ work, i, score: Math.log10(work.citedBy + 1) - i * 0.1 })).sort((a, b) => b.score - a.score || a.i - b.i).slice(0, MAX_WORKS).map(row => row.work);
}

const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const nextUtcMidnight = (ms: number) => Date.UTC(new Date(ms).getUTCFullYear(), new Date(ms).getUTCMonth(), new Date(ms).getUTCDate() + 1);
function dailyLimit(env: Env): number {
  const set = env.OPENALEX_DAILY_LIMIT?.trim();
  if (set && Number.isFinite(Number(set)) && Number(set) >= 0) return Math.floor(Number(set));
  return env.OPENALEX_API_KEY?.trim() ? DAILY_SEARCHES.withKey : DAILY_SEARCHES.withoutKey;
}
/** Counts one outbound request against today's allowance (UTC, as OpenAlex resets). False when the day is spent. */
function spend(now: number, env: Env): boolean {
  const day = utcDay(now);
  if (state.day !== day) { state.day = day; state.used = 0; }
  if (now < state.spentUntil || state.used >= dailyLimit(env)) return false;
  state.used++;
  return true;
}

/** What each outcome in the log means for the person asking. */
const STATUS: Record<string, SearchStatus> = {
  ok: "ok", cached: "ok", none: "no_results", disabled: "disabled", unsafe_query: "filtered", over_budget: "limit_reached", allowance_spent: "limit_reached",
  timeout: "timeout", not_reachable: "not_reachable", refused: "error", invalid_payload: "error", failed: "error",
};

/**
 * Never throws and never waits past its time limit: when OpenAlex is slow, down, over its allowance or sends
 * something unexpected, the result is no research and Ask answers without it. The result says which of those it
 * was (`status`), and so does the one log line, which carries no question text.
 */
export async function searchResearch(query: string, deps: ResearchDeps = {}): Promise<ResearchResult> {
  const env = deps.env ?? process.env, now = deps.now ?? Date.now, send = deps.fetch ?? fetch;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)));
  const started = now(), deadline = started + (deps.timeoutMs ?? 6000);
  const done = (outcome: string, works: ResearchWork[] = [], httpStatus?: number, reason?: string) => {
    const status: SearchStatus = (outcome === "ok" || outcome === "cached") && !works.length ? "no_results" : STATUS[outcome] ?? "error";
    console.info(JSON.stringify({ event: "ask_research_search", outcome, status, ...(httpStatus ? { http_status: httpStatus } : {}), ...(reason ? { reason } : {}), ms: now() - started, found: works.length, used_today: state.used }));
    return searched(works, status);
  };
  if (!researchEnabled(env)) return done("disabled");
  // The same guard that builds the query is applied again here, so nothing else can reach the request.
  if (!isSafeResearchQuery(query)) return done("unsafe_query");
  const cached = state.cache.get(query);
  if (cached && started - cached.at < CACHE_MS) return done("cached", cached.works);
  const key = env.OPENALEX_API_KEY?.trim(), mailto = env.OPENALEX_MAILTO?.trim();
  const url = `${ENDPOINT}?${new URLSearchParams({ search: query, filter: "type:article|review,is_retracted:false,has_abstract:true", per_page: String(REQUESTED), select: FIELDS })}`;
  // The key travels in a header, so it never appears in an address or a log. The contact is a courtesy; OpenAlex no longer uses it for limits.
  const headers: Record<string, string> = { accept: "application/json", "user-agent": `one-dhs-pac-ask/1.0${mailto && /^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(mailto) ? ` (mailto:${mailto})` : ""}`, ...(key ? { authorization: `Bearer ${key}` } : {}) };
  let status = 0;
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!spend(now(), env)) return done("over_budget");
      const left = deadline - now();
      if (left <= 0) return done("timeout");
      const response = await send(url, { headers, signal: AbortSignal.timeout(left), cache: "no-store" });
      status = response.status;
      if (response.ok) {
        const reply = Reply.safeParse(await response.json());
        if (!reply.success) return done("invalid_payload", [], status);
        const works = established(reply.data.results.map(researchWork).filter((work): work is ResearchWork => work !== null && work.abstract.length > 80));
        if (state.cache.size >= CACHE_ENTRIES) state.cache.delete(state.cache.keys().next().value!);
        state.cache.set(query, { at: started, works });
        return done("ok", works, status);
      }
      if (status === 429) {
        const body = await response.json().catch(() => null) as { reason?: unknown; error?: unknown } | null;
        // The day's allowance at OpenAlex is spent: stop asking until it resets at midnight UTC.
        if (body?.reason === "daily_budget" || body?.error === "not_enough_credits") { state.spentUntil = nextUtcMidnight(now()); return done("allowance_spent", [], status); }
      }
      if (attempt > 0 || (status !== 429 && status < 500)) return done("refused", [], status);
      const wait = status === 429 ? Math.min(2000, Math.max(250, Number(response.headers.get("retry-after")) * 1000 || 1000)) : 500;
      if (now() + wait >= deadline) return done("refused", [], status);
      await sleep(wait);
    }
    return done("refused", [], status);
  } catch (error) {
    // A request that never got an answer is a network problem or a timeout, not "no studies found". The reason is an
    // error code such as ENOTFOUND or ETIMEDOUT, never the query.
    const why = failureStatus(error);
    return done(why === "timeout" ? "timeout" : why === "not_reachable" ? "not_reachable" : "failed", [], status || undefined, failureCode(error));
  }
}
