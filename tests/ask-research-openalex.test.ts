import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { abstractFrom, researchWork, resetResearchState, searchResearch } from "../lib/ask/openalex";

const ABSTRACT = "Psychological safety describes a shared belief that a team is safe for interpersonal risk taking. This review summarizes what is known about how it develops and how it relates to learning in teams and organizations.";
const invert = (text: string) => text.split(" ").reduce<Record<string, number[]>>((index, word, at) => { (index[word] ??= []).push(at); return index; }, {});
const work = (n: number, extra: Record<string, unknown> = {}) => ({
  id: `https://openalex.org/W${n}`, doi: `https://doi.org/10.1146/example-${n}`, display_name: `Psychological <i>Safety</i>  study ${n}`, publication_year: 2014, type: "review", cited_by_count: 1200,
  authorships: [{ author: { display_name: "Amy C. Edmondson" } }, { author: { display_name: "Zhike Lei" } }],
  primary_location: { source: { display_name: "Annual Review of Organizational Psychology and Organizational Behavior" } },
  open_access: { is_oa: true, oa_url: "https://example.org/paper.pdf" }, abstract_inverted_index: invert(ABSTRACT), unknown_field: { anything: true }, ...extra,
});
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
const env = { ASK_RESEARCH: "on" };
const sleep = async () => {};
let log: ReturnType<typeof vi.spyOn>;

beforeEach(() => { resetResearchState(); log = vi.spyOn(console, "info").mockImplementation(() => {}); });

describe("OpenAlex records", () => {
  it("rebuilds an abstract from its inverted index", () => {
    expect(abstractFrom({ teams: [3], Safety: [0], in: [2, 5], matters: [1], and: [4], organizations: [6] })).toBe("Safety matters in teams and in organizations");
    expect(abstractFrom(invert(ABSTRACT))).toBe(ABSTRACT);
    expect(abstractFrom(null)).toBe("");
    expect(abstractFrom(invert("word ".repeat(900).trim())).length).toBeLessThanOrEqual(1802);
  });
  it("keeps clean citation fields and links to the DOI", () => {
    expect(researchWork(work(1))).toEqual({ id: "https://openalex.org/W1", title: "Psychological Safety study 1", authors: ["Amy C. Edmondson", "Zhike Lei"], year: 2014, source: "Annual Review of Organizational Psychology and Organizational Behavior", type: "review", doi: "https://doi.org/10.1146/example-1", url: "https://doi.org/10.1146/example-1", openAccessUrl: "https://example.org/paper.pdf", citedBy: 1200, abstract: ABSTRACT });
  });
  it("falls back to the OpenAlex page without a DOI and drops an unsafe free-text link", () => {
    const found = researchWork(work(2, { doi: "javascript:alert(1)", open_access: { is_oa: true, oa_url: "http://insecure.example/paper.pdf" } }));
    expect(found?.doi).toBeNull();
    expect(found?.url).toBe("https://openalex.org/W2");
    expect(found?.openAccessUrl).toBeNull();
    expect(researchWork(work(3, { open_access: { is_oa: false, oa_url: "https://example.org/x.pdf" } }))?.openAccessUrl).toBeNull();
  });
  it("rejects a record that is not a work or has no title", () => {
    expect(researchWork({ id: "https://evil.example/W1", display_name: "x" })).toBeNull();
    expect(researchWork(work(4, { display_name: null }))).toBeNull();
    expect(researchWork(work(5, { abstract_inverted_index: { word: ["0"] } }))).toBeNull();
    expect(researchWork("nope")).toBeNull();
  });
});

describe("OpenAlex search", () => {
  it("sends only the topic words, asks for a handful of fields and caps the results", async () => {
    const fetch = vi.fn(async (..._args: unknown[]) => json({ meta: { count: 9 }, results: [1, 2, 3, 4, 5, 6].map(n => work(n)) }));
    const found = await searchResearch("psychological safety teams", { fetch: fetch as never, env, sleep });
    expect(found).toHaveLength(4);
    const [address, init] = fetch.mock.calls[0] as [string, RequestInit];
    const url = new URL(address);
    expect(url.origin + url.pathname).toBe("https://api.openalex.org/works");
    expect(url.searchParams.get("search")).toBe("psychological safety teams");
    expect(url.searchParams.get("per_page")).toBe("20");
    expect(url.searchParams.get("select")).toContain("abstract_inverted_index");
    expect(url.searchParams.has("api_key")).toBe(false);
    expect(url.searchParams.has("mailto")).toBe(false);
    expect((init.headers as Record<string, string>).authorization).toBeUndefined();
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });
  it("puts widely cited matches ahead of little-cited ones without dropping a close match far down", async () => {
    const cited = [3, 0, 40, 0, 9000, 1, 120, 0];
    const fetch = vi.fn(async (..._args: unknown[]) => json({ results: cited.map((count, i) => work(i + 1, { cited_by_count: count })) }));
    const found = await searchResearch("psychological safety teams", { fetch: fetch as never, env, sleep });
    expect(found.map(w => w.citedBy)).toEqual([9000, 120, 40, 3]);
  });
  it("picks the key and contact up from the environment, in headers only", async () => {
    const fetch = vi.fn(async (..._args: unknown[]) => json({ results: [work(1)] }));
    await searchResearch("psychological safety teams", { fetch: fetch as never, env: { ...env, OPENALEX_API_KEY: " secret-key ", OPENALEX_MAILTO: "owner@example.org" }, sleep });
    const [address, init] = fetch.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers.authorization).toBe("Bearer secret-key");
    expect(headers["user-agent"]).toContain("mailto:owner@example.org");
    expect(address).not.toContain("secret-key");
    expect(address).not.toContain("owner@example.org");
  });
  it("refuses a query that is not plain topic words", async () => {
    const fetch = vi.fn();
    for (const query of ["maria.lopez@example.org burnout", "case 12345678 burnout", "burnout", "What does research say about Maria?", "a b c d e f g h i"]) expect(await searchResearch(query, { fetch: fetch as never, env, sleep })).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("answers a repeated query from the cache without spending the allowance", async () => {
    let now = Date.UTC(2026, 11, 4, 12);
    const fetch = vi.fn(async (..._args: unknown[]) => json({ results: [work(1)] }));
    const deps = { fetch: fetch as never, env, sleep, now: () => now };
    await searchResearch("psychological safety teams", deps);
    expect(await searchResearch("psychological safety teams", deps)).toHaveLength(1);
    expect(fetch).toHaveBeenCalledTimes(1);
    now += 16 * 60_000;
    await searchResearch("psychological safety teams", deps);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("stops at the daily budget and starts again the next UTC day", async () => {
    let now = Date.UTC(2026, 11, 4, 12);
    const fetch = vi.fn(async (..._args: unknown[]) => json({ results: [work(1)] }));
    const deps = { fetch: fetch as never, env: { ...env, OPENALEX_DAILY_LIMIT: "2" }, sleep, now: () => now };
    expect(await searchResearch("burnout supervision", deps)).toHaveLength(1);
    expect(await searchResearch("mentoring retention", deps)).toHaveLength(1);
    expect(await searchResearch("trauma informed practice", deps)).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(await searchResearch("burnout supervision", deps)).toHaveLength(1);
    now = Date.UTC(2026, 11, 5, 0, 1);
    expect(await searchResearch("trauma informed practice", deps)).toHaveLength(1);
    expect(fetch).toHaveBeenCalledTimes(3);
  });
  it("allows more searches a day with a key than without one", async () => {
    const fetch = vi.fn(async (..._args: unknown[]) => json({ results: [] }));
    const words = "alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike november oscar papa quebec romeo sierra tango".split(" ");
    const queries = words.flatMap(a => words.map(b => `${a} ${b}`)).slice(0, 100);
    for (const query of queries) await searchResearch(query, { fetch: fetch as never, env, sleep });
    expect(fetch).toHaveBeenCalledTimes(80);
    resetResearchState(); fetch.mockClear();
    for (const query of queries) await searchResearch(query, { fetch: fetch as never, env: { ...env, OPENALEX_API_KEY: "k" }, sleep });
    expect(fetch).toHaveBeenCalledTimes(100);
  });
  it("tries once more after a 429 or a server error, then gives up", async () => {
    const waits: number[] = [];
    const record = async (ms: number) => { waits.push(ms); };
    const busy = vi.fn(async (..._args: unknown[]) => json({ error: "Rate limit exceeded", reason: "requests_per_second" }, 429, { "retry-after": "1" }));
    expect(await searchResearch("psychological safety teams", { fetch: busy as never, env, sleep: record })).toEqual([]);
    expect(busy).toHaveBeenCalledTimes(2);
    expect(waits).toEqual([1000]);
    const recovers = vi.fn<(...args: unknown[]) => Promise<Response>>().mockResolvedValueOnce(json({ error: "down" }, 503)).mockResolvedValueOnce(json({ results: [work(1)] }));
    expect(await searchResearch("mentoring retention", { fetch: recovers as never, env, sleep: record })).toHaveLength(1);
    expect(recovers).toHaveBeenCalledTimes(2);
    const refused = vi.fn(async (..._args: unknown[]) => json({ error: "Invalid or missing API key" }, 401));
    expect(await searchResearch("burnout supervision", { fetch: refused as never, env, sleep: record })).toEqual([]);
    expect(refused).toHaveBeenCalledTimes(1);
  });
  it("stops asking for the rest of the day once OpenAlex says the allowance is spent", async () => {
    let now = Date.UTC(2026, 11, 4, 12);
    const fetch = vi.fn<(...args: unknown[]) => Promise<Response>>().mockResolvedValueOnce(json({ error: "Rate limit exceeded", reason: "daily_budget" }, 429)).mockResolvedValue(json({ results: [work(1)] }));
    const deps = { fetch: fetch as never, env, sleep, now: () => now };
    expect(await searchResearch("psychological safety teams", deps)).toEqual([]);
    expect(await searchResearch("mentoring retention", deps)).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(1);
    now = Date.UTC(2026, 11, 5, 0, 1);
    expect(await searchResearch("mentoring retention", deps)).toHaveLength(1);
  });
  it("returns nothing on a timeout, a network failure or a payload it does not recognize", async () => {
    const slow = vi.fn((_url: unknown, init?: RequestInit) => new Promise<Response>((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal!.reason))));
    expect(await searchResearch("psychological safety teams", { fetch: slow as never, env, sleep, timeoutMs: 30 })).toEqual([]);
    const down = vi.fn(async () => { throw new TypeError("fetch failed"); });
    expect(await searchResearch("mentoring retention", { fetch: down as never, env, sleep })).toEqual([]);
    for (const [i, body] of [{ results: "none" }, { message: "ok" }, [], null].entries()) expect(await searchResearch(["burnout supervision", "peer support", "team learning", "reflective practice"][i], { fetch: (async () => json(body)) as never, env, sleep })).toEqual([]);
    const html = vi.fn(async () => new Response("<html>gateway</html>", { status: 200 }));
    expect(await searchResearch("inclusive meetings", { fetch: html as never, env, sleep })).toEqual([]);
    const mixed = vi.fn(async () => json({ results: [{ id: "bad" }, work(7), work(8, { abstract_inverted_index: null })] }));
    expect((await searchResearch("accessible meetings", { fetch: mixed as never, env, sleep })).map(w => w.id)).toEqual(["https://openalex.org/W7"]);
  });
  it("does nothing when research is switched off", async () => {
    const fetch = vi.fn();
    expect(await searchResearch("psychological safety teams", { fetch: fetch as never, env: { ASK_RESEARCH: "off" }, sleep })).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("logs one short line per search, without the query", async () => {
    await searchResearch("psychological safety teams", { fetch: (async () => json({ results: [work(1)] })) as never, env, sleep });
    expect(log).toHaveBeenCalledTimes(1);
    const line = String(log.mock.calls[0][0]);
    expect(JSON.parse(line)).toMatchObject({ event: "ask_research_search", outcome: "ok", status: "ok", http_status: 200, found: 1 });
    expect(line).not.toMatch(/psychological|safety|teams/);
  });
});
