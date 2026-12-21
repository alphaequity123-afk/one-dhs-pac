import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { findingsFrom, googleFindings, namedSourceCites, openAiFindings, resetWebSearchState, searchWeb, WEB_INSTRUCTIONS } from "@/lib/ask/web-search";
import { groundedPositions } from "@/lib/ask/vertex";
import { resetResearchState, searchResearch } from "@/lib/ask/openalex";
import { asksForOutsideCheck, asksForResearch, asksToVerify, reformulatedWebQuestion, shouldSearchResearch, shouldSearchWeb } from "@/lib/ask/search-policy";
import { failureStatus, recordSearchStatus, researchUnavailableNote, searched, searchNotCompleted, searchStatusOf, webUnavailableGuidance } from "@/lib/ask/search-status";

/**
 * Replies in the shape the providers send, replayed without a network.
 *
 * OpenAI Responses API with the web_search tool (developers.openai.com/api/docs/guides/tools-web-search, read
 * 2026-12-20): a `web_search_call` item whose `action.sources` lists the pages read (with
 * include: ["web_search_call.action.sources"]), then a `message` whose `output_text` carries `url_citation`
 * annotations with `start_index`, `end_index`, `url` and `title`. The citation is written after the statement,
 * as a markdown link in parentheses, and the annotation covers that link. Seen on the Railway site the same day:
 * {"event":"ask_web_reply","searches":1,"pages":13,"cites":4,"chars":2211,"none":false} followed by
 * {"event":"ask_web_search","ms":2814,"found":0}, and, when something was kept, a finding whose whole text was
 * "- Can anyone live on $7.25 an hour?, Published on Tuesday, December 01".
 *
 * Google grounding metadata (docs.cloud.google.com …/reference/rest/v1/GroundingMetadata, read 2026-12-20):
 * `groundingChunks[].web` {uri, title, domain}, `groundingSupports[]` {segment {partIndex, startIndex, endIndex,
 * text}, groundingChunkIndices}; segment positions are bytes inside one part.
 */
type Annotation = { type: "url_citation"; url: string; title: string; start_index: number; end_index: number };
/** Builds an OpenAI reply text from pieces, with an annotation over each link exactly as the API places it. */
function openAiText(pieces: Array<string | { title: string; url: string; wrap?: boolean }>) {
  let text = "";
  const annotations: Annotation[] = [];
  for (const piece of pieces) {
    if (typeof piece === "string") { text += piece; continue; }
    const link = `[${piece.title}](${piece.url})`;
    if (piece.wrap !== false) text += "(";
    annotations.push({ type: "url_citation", url: piece.url, title: piece.title, start_index: text.length, end_index: text.length + link.length });
    text += link;
    if (piece.wrap !== false) text += ")";
  }
  return { text, annotations };
}
const openAiReply = (text: string, annotations: Annotation[], sources: Array<{ url: string; title?: string }>) => ({ output: [
  { type: "web_search_call", id: "ws_1", status: "completed", action: { type: "search", query: "federal poverty guideline household of four", sources } },
  { type: "message", id: "msg_1", status: "completed", role: "assistant", content: [{ type: "output_text", text, annotations }] },
] });

const ASPE = "https://aspe.hhs.gov/topics/poverty-economic-mobility/poverty-guidelines?utm_source=openai";
const FEDREG = "https://www.federalregister.gov/documents/2026/01/15/annual-update-of-the-hhs-poverty-guidelines?utm_source=openai";
const NEWS = "https://theweek.com/business/economy/wages-can-anyone-live-on-7-25-an-hour?utm_source=openai";

describe("web findings from an OpenAI reply", () => {
  it("keeps the statement written before each citation, which the old reading threw away", () => {
    const { text, annotations } = openAiText([
      "The 2026 federal poverty guideline for a household of four in the 48 contiguous states and the District of Columbia is $33,000. ", { title: "aspe.hhs.gov", url: ASPE },
      "\n\nThe U.S. Department of Health and Human Services published the annual update in the Federal Register on January 15, 2026. ", { title: "federalregister.gov", url: FEDREG },
    ]);
    const found = openAiFindings(openAiReply(text, annotations, [{ url: ASPE }, { url: FEDREG }, { url: NEWS }]));
    expect(found.status).toBe("ok");
    expect(found.shape).toMatchObject({ searches: 1, pages: 3, cites: 2, none: false });
    expect(found.findings).toEqual([
      { url: "https://aspe.hhs.gov/topics/poverty-economic-mobility/poverty-guidelines", title: "aspe.hhs.gov", text: "The 2026 federal poverty guideline for a household of four in the 48 contiguous states and the District of Columbia is $33,000." },
      { url: "https://www.federalregister.gov/documents/2026/01/15/annual-update-of-the-hhs-poverty-guidelines", title: "federalregister.gov", text: "The U.S. Department of Health and Human Services published the annual update in the Federal Register on January 15, 2026." },
    ]);
  });

  it("ties each statement to its own page when several citations share a paragraph, and not to the next one", () => {
    const { text, annotations } = openAiText([
      "The federal minimum wage is $7.25 an hour under the Fair Labor Standards Act. ", { title: "dol.gov", url: "https://www.dol.gov/agencies/whd/minimum-wage" },
      " Minnesota's rate for 2026 is $11.41 an hour for all employers. ", { title: "dli.mn.gov", url: "https://www.dli.mn.gov/minwage" },
      " Some cities set a higher rate.",
    ]);
    const found = findingsFrom(text, annotations.map(a => ({ url: a.url, title: a.title, start: a.start_index, end: a.end_index })));
    expect(found).toEqual([
      { url: "https://www.dol.gov/agencies/whd/minimum-wage", title: "dol.gov", text: "The federal minimum wage is $7.25 an hour under the Fair Labor Standards Act." },
      { url: "https://www.dli.mn.gov/minwage", title: "dli.mn.gov", text: "Minnesota's rate for 2026 is $11.41 an hour for all employers." },
    ]);
    // The closing sentence has no page behind it, so it is not evidence.
    expect(found.map(f => f.text).join(" ")).not.toContain("Some cities");
  });

  it("gives one statement to both pages when two citations follow it", () => {
    const { text, annotations } = openAiText([
      "- **Effective communication:** Title II requires state and local governments to give primary consideration to the aid the person requests ",
      { title: "ada.gov", url: "https://www.ada.gov/resources/effective-communication/" }, " ", { title: "ecfr.gov", url: "https://www.ecfr.gov/current/title-28/section-35.160" }, ".",
    ]);
    const found = findingsFrom(text, annotations.map(a => ({ url: a.url, title: a.title, start: a.start_index, end: a.end_index })));
    expect(found.map(f => f.url)).toEqual(["https://www.ada.gov/resources/effective-communication/", "https://www.ecfr.gov/current/title-28/section-35.160"]);
    for (const finding of found) expect(finding.text).toBe("Effective communication: Title II requires state and local governments to give primary consideration to the aid the person requests.");
  });

  it("does not treat a list of headlines as findings", () => {
    const { text, annotations } = openAiText([
      "The federal minimum wage is $7.25 an hour. ", { title: "dol.gov", url: "https://www.dol.gov/agencies/whd/minimum-wage" },
      "\n\n## Recent coverage:\n- ", { title: "Can anyone live on $7.25 an hour?", url: NEWS, wrap: false }, ", Published on Tuesday, December 01\n- ",
      { title: "States raising wages in 2027", url: "https://example-news.com/wages", wrap: false }, "\n",
    ]);
    const found = openAiFindings(openAiReply(text, annotations, [{ url: NEWS }]));
    expect(found.findings.map(f => f.url)).toEqual(["https://www.dol.gov/agencies/whd/minimum-wage"]);
    expect(JSON.stringify(found.findings)).not.toContain("Published on");
  });

  it("reports a reply made only of headlines as filtered, not as found", () => {
    const { text, annotations } = openAiText(["## Recent coverage:\n- ", { title: "Can anyone live on $7.25 an hour?", url: NEWS, wrap: false }, ", Published on Tuesday, December 01"]);
    expect(openAiFindings(openAiReply(text, annotations, [{ url: NEWS }]))).toMatchObject({ findings: [], status: "filtered" });
  });

  it("never treats an uncited statement as evidence, however many pages were read", () => {
    const reply = openAiReply("The guideline for a household of four is $33,000 this year. It rises with household size.", [], [{ url: ASPE }, { url: FEDREG }]);
    expect(openAiFindings(reply)).toMatchObject({ findings: [], status: "filtered", shape: { pages: 2, cites: 0 } });
  });

  it("uses a link written in the reply when the citation's position is missing, but only to a page the search returned", () => {
    const text = "The guideline for a household of four is $33,000 in 2026. ([aspe.hhs.gov](" + ASPE + ")) Experts expect it to rise. ([made-up.example](https://made-up.example/page))";
    // Positions absent, as when an annotation carries no indexes.
    const found = findingsFrom(text, [{ url: ASPE, title: "Poverty Guidelines", start: 0, end: 0 }], [{ url: ASPE }]);
    expect(found).toEqual([{ url: "https://aspe.hhs.gov/topics/poverty-economic-mobility/poverty-guidelines", title: "Poverty Guidelines", text: "The guideline for a household of four is $33,000 in 2026." }]);
  });

  it("does not trust a citation position that does not land on its link", () => {
    const { text, annotations } = openAiText([
      "Minnesota’s “large employer” rate is $11.41 an hour — effective January 1, 2026. ", { title: "dli.mn.gov", url: "https://www.dli.mn.gov/minwage" },
      " The federal rate is $7.25 an hour. ", { title: "dol.gov", url: "https://www.dol.gov/agencies/whd/minimum-wage" },
    ]);
    // Positions counted in bytes instead of characters drift after the curly quotes and the dash.
    const drifted = annotations.map((a, i) => ({ ...a, start_index: a.start_index + 8 + i * 40, end_index: a.end_index + 8 + i * 40 }));
    const found = openAiFindings(openAiReply(text, drifted, []));
    expect(found.findings).toEqual([
      { url: "https://www.dli.mn.gov/minwage", title: "dli.mn.gov", text: "Minnesota’s “large employer” rate is $11.41 an hour — effective January 1, 2026." },
      { url: "https://www.dol.gov/agencies/whd/minimum-wage", title: "dol.gov", text: "The federal rate is $7.25 an hour." },
    ]);
    expect(found.shape.cites).toBe(2);
  });

  it("reads a citation standing on its own line under the paragraph it supports", () => {
    const { text, annotations } = openAiText(["Olmstead v. L.C. held that unjustified segregation of people with disabilities is discrimination under the ADA.\n", { title: "ada.gov", url: "https://www.ada.gov/olmstead/" }]);
    const found = findingsFrom(text, annotations.map(a => ({ url: a.url, title: a.title, start: a.start_index, end: a.end_index })));
    expect(found[0].text).toBe("Olmstead v. L.C. held that unjustified segregation of people with disabilities is discrimination under the ADA.");
  });

  it("gives nothing for NONE, an empty reply or an address that is not a web page", () => {
    expect(openAiFindings(openAiReply("NONE", [], []))).toMatchObject({ findings: [], status: "no_results", shape: { none: true } });
    expect(openAiFindings({ output: [] })).toMatchObject({ findings: [], status: "no_results" });
    expect(findingsFrom("A statement long enough to keep, with a bad link after it. ([x](javascript:alert(1)))", [{ url: "javascript:alert(1)", title: "x", start: 59, end: 82 }])).toEqual([]);
  });

  it("asks for specific, attributable findings from primary publishers without naming a list of websites", () => {
    expect(WEB_INSTRUCTIONS).toContain("Prefer primary and official publishers");
    expect(WEB_INSTRUCTIONS).toContain("Cite the page each finding came from immediately after that finding");
    expect(WEB_INSTRUCTIONS).toContain("Do not add a list of links");
    expect(WEB_INSTRUCTIONS).not.toMatch(/\b[\w-]+\.(?:gov|org|com|edu)\b/);
  });
});

describe("web findings from a Google grounded reply", () => {
  const chunks = [
    { uri: "https://www.dol.gov/agencies/whd/minimum-wage", title: "dol.gov", domain: "dol.gov" },
    { uri: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AbC", title: "taxcoursesonline.com", domain: "taxcoursesonline.com" },
  ];

  it("turns Google's byte positions into character positions, across parts", () => {
    const parts = ["Workers’ wages — the “floor” is $7.25. ", "Minnesota’s rate is higher."];
    const bytes = (text: string) => Buffer.byteLength(text, "utf8");
    const first = groundedPositions(parts, { partIndex: 0, startIndex: bytes("Workers’ wages — "), endIndex: bytes("Workers’ wages — the “floor” is $7.25.") });
    expect(parts.join("").slice(first.start, first.end)).toBe("the “floor” is $7.25.");
    const second = groundedPositions(parts, { partIndex: 1, startIndex: 0, endIndex: bytes(parts[1]) });
    expect(parts.join("").slice(second.start, second.end)).toBe("Minnesota’s rate is higher.");
    expect(groundedPositions(["abc"], {})).toEqual({ start: 0, end: 0 });
    expect(groundedPositions(["abc"], { startIndex: 2, endIndex: 99 })).toEqual({ start: 2, end: 3 });
  });

  it("keeps each supported passage with the pages behind it", () => {
    const text = "The federal minimum wage for covered nonexempt employees is $7.25 per hour.\n* **January 1 through June 30:** 72.5 cents per mile\n* **July 1 through December 31:** 76 cents per mile";
    const second = "* **January 1 through June 30:** 72.5 cents per mile";
    const found = googleFindings({ text, chunks, queries: 2, supports: [
      { start: 0, end: 75, text: "The federal minimum wage for covered nonexempt employees is $7.25 per hour.", chunks: [0] },
      // No text given: the position alone places it.
      { start: text.indexOf(second), end: text.indexOf(second) + second.length, text: "", chunks: [1] },
    ] });
    expect(found.status).toBe("ok");
    expect(found.shape).toMatchObject({ searches: 2, pages: 2, cites: 2 });
    expect(found.findings).toEqual([
      { url: "https://www.dol.gov/agencies/whd/minimum-wage", title: "dol.gov", text: "The federal minimum wage for covered nonexempt employees is $7.25 per hour." },
      { url: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AbC", title: "taxcoursesonline.com", text: "January 1 through June 30: 72.5 cents per mile" },
    ]);
  });

  it("accepts a site named after a finding when Google attached no passages, and nothing else", () => {
    const text = "The federal minimum wage is $7.25 per hour under the Fair Labor Standards Act (dol.gov). Many states set a higher wage.";
    expect(namedSourceCites(text, chunks.map(chunk => ({ url: chunk.uri, title: chunk.title, domain: chunk.domain })))).toHaveLength(1);
    const found = googleFindings({ text, chunks, supports: [], queries: 1 });
    expect(found.findings).toEqual([{ url: "https://www.dol.gov/agencies/whd/minimum-wage", title: "dol.gov", text: "The federal minimum wage is $7.25 per hour under the Fair Labor Standards Act." }]);
    // A site the search did not return is not a citation.
    expect(googleFindings({ text: "The wage is $7.25 per hour under federal law (wikipedia.org).", chunks, supports: [], queries: 1 })).toMatchObject({ findings: [], status: "filtered" });
    // Pages were read but nothing in the reply is tied to one.
    expect(googleFindings({ text: "The wage is $7.25 per hour under federal law.", chunks, supports: [], queries: 1 })).toMatchObject({ findings: [], status: "filtered" });
    // The model answered without searching.
    expect(googleFindings({ text: "The wage is $7.25 per hour under federal law.", chunks: [], supports: [], queries: 0 })).toMatchObject({ findings: [], status: "no_results" });
  });
});

describe("searchWeb says how the search went", () => {
  const cited = () => {
    const { text, annotations } = openAiText(["The 2026 poverty guideline for a household of four is $33,000. ", { title: "aspe.hhs.gov", url: ASPE }]);
    return openAiReply(text, annotations, [{ url: ASPE }]);
  };
  const uncited = () => openAiReply("The guideline is about $33,000 for a household of four this year.", [], [{ url: NEWS }]);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const VERIFY = "What is the current federal poverty guideline for a household of four? Please verify with a current source.";
  let log: ReturnType<typeof vi.spyOn>, errors: ReturnType<typeof vi.spyOn>;
  const lines = (event: string) => [...log.mock.calls, ...errors.mock.calls].map(call => { try { return JSON.parse(String(call[0])); } catch { return {}; } }).filter(line => line.event === event);
  const sent = (fetch: ReturnType<typeof vi.fn>, call: number) => JSON.parse(String((fetch.mock.calls[call][1] as RequestInit).body)) as { input: string; tools: unknown[]; tool_choice: string; include: string[]; instructions: string };

  beforeEach(() => {
    vi.stubEnv("AI_PROVIDER", ""); vi.stubEnv("OPENAI_API_KEY", "test-key"); vi.stubEnv("ASK_WEB_SEARCH", "on"); vi.stubEnv("ASK_WEB_WAIT_MS", "8000");
    log = vi.spyOn(console, "info").mockImplementation(() => {}); errors = vi.spyOn(console, "error").mockImplementation(() => {});
    resetWebSearchState();
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });

  it("returns findings with status ok and one log line that carries no question", async () => {
    const fetch = vi.fn(async () => json(cited()));
    vi.stubGlobal("fetch", fetch);
    const found = await searchWeb(VERIFY);
    expect(found).toHaveLength(1);
    expect(found.status).toBe("ok");
    expect(found.retried).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(sent(fetch, 0)).toMatchObject({ tools: [{ type: "web_search" }], tool_choice: "required", include: ["web_search_call.action.sources"] });
    expect(lines("ask_web_search")).toEqual([expect.objectContaining({ provider: "openai", status: "ok", found: 1, retried: false })]);
    expect(lines("ask_web_reply")[0]).toMatchObject({ searches: 1, pages: 1, cites: 1, kept: 1, status: "ok" });
    expect(JSON.stringify([...log.mock.calls, ...errors.mock.calls])).not.toContain("poverty");
  });

  it("tries once more, in different words, when a question that asks for verification finds nothing", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(json(uncited())).mockResolvedValueOnce(json(cited()));
    vi.stubGlobal("fetch", fetch);
    const found = await searchWeb(VERIFY);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(found.status).toBe("ok");
    expect(found.retried).toBe(true);
    expect(sent(fetch, 1).input).not.toBe(sent(fetch, 0).input);
    expect(sent(fetch, 1).input).toContain("What is the current federal poverty guideline for a household of four?");
    expect(sent(fetch, 1).input).toContain("Search again with different words");
    expect(sent(fetch, 1).input).not.toMatch(/please verify/i);
    expect(lines("ask_web_search")).toEqual([expect.objectContaining({ status: "ok", found: 1, retried: true })]);
  });

  it("never tries more than twice, and keeps the first reason when the second try also finds nothing", async () => {
    const fetch = vi.fn(async () => json(uncited()));
    vi.stubGlobal("fetch", fetch);
    const found = await searchWeb(VERIFY);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(found).toEqual([]);
    expect(found.status).toBe("filtered");
    expect(found.retried).toBe(true);
  });

  it("does not try again for a question that asks for no outside check, or when the time left is too short", async () => {
    const fetch = vi.fn(async () => json(uncited()));
    vi.stubGlobal("fetch", fetch);
    const plain = await searchWeb("How can I open a team meeting so quieter people speak?");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(plain.status).toBe("filtered");
    expect(plain.retried).toBe(false);
    // 5 seconds of an 8 second wait already used by the first search: a second one would not fit.
    let now = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const slow = vi.fn(async () => { now += 5000; return json(uncited()); });
    vi.stubGlobal("fetch", slow);
    const late = await searchWeb(VERIFY);
    expect(slow).toHaveBeenCalledTimes(1);
    expect(late.retried).toBe(false);
    // With no budget at all there is no second try either.
    const none = vi.fn(async () => json(uncited()));
    vi.stubGlobal("fetch", none);
    await searchWeb(VERIFY, 25_000, { budgetMs: 0 });
    expect(none).toHaveBeenCalledTimes(1);
  });

  it("tells a network failure, a timeout, a refusal and a switched-off search apart, and does not retry them", async () => {
    const down = vi.fn(async () => { throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } }); });
    vi.stubGlobal("fetch", down);
    expect((await searchWeb(VERIFY)).status).toBe("not_reachable");
    expect(down).toHaveBeenCalledTimes(1);
    expect(lines("ask_web_reply").at(-1)).toMatchObject({ status: "not_reachable", reason: "ENOTFOUND" });

    vi.stubGlobal("fetch", vi.fn(async () => { throw new DOMException("The operation was aborted due to timeout", "TimeoutError"); }));
    expect((await searchWeb(VERIFY)).status).toBe("timeout");

    const refused = vi.fn(async () => json({ error: { message: "bad request" } }, 400));
    vi.stubGlobal("fetch", refused);
    expect((await searchWeb(VERIFY)).status).toBe("error");
    expect(refused).toHaveBeenCalledTimes(1);
    expect(lines("ask_web_reply").at(-1)).toMatchObject({ status: "error", reason: "http_400" });

    vi.stubEnv("OPENAI_API_KEY", "");
    expect((await searchWeb(VERIFY)).status).toBe("disabled");
    vi.stubEnv("ASK_WEB_SEARCH", "off");
    const off = vi.fn();
    vi.stubGlobal("fetch", off);
    expect((await searchWeb(VERIFY)).status).toBe("disabled");
    expect(off).not.toHaveBeenCalled();
  });

  it("reads a Google reply end to end, and stops waiting on forwards that cannot be reached", async () => {
    vi.stubEnv("AI_PROVIDER", "gemini"); vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const redirect = "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AbC123";
    const text = "The federal minimum wage is $7.25 per hour — unchanged since 2009.";
    const reply = { candidates: [{ content: { parts: [{ text: "thinking", thought: true }, { text }] }, groundingMetadata: {
      webSearchQueries: ["federal minimum wage"], groundingChunks: [{ web: { uri: redirect, title: "dol.gov", domain: "dol.gov" } }],
      groundingSupports: [{ segment: { partIndex: 0, startIndex: 0, endIndex: Buffer.byteLength(text, "utf8"), text }, groundingChunkIndices: [0] }] } }] };
    const forwarded = vi.fn(async (url: string | URL | Request, _init?: RequestInit) => String(url).startsWith("https://generativelanguage.googleapis.com/")
      ? json(reply) : new Response(null, { status: 302, headers: { location: "https://www.dol.gov/agencies/whd/minimum-wage" } }));
    vi.stubGlobal("fetch", forwarded);
    const found = await searchWeb("What is the federal minimum wage?");
    expect(found.status).toBe("ok");
    expect(found[0]).toEqual({ url: "https://www.dol.gov/agencies/whd/minimum-wage", title: "dol.gov", text });
    const request = JSON.parse(String((forwarded.mock.calls[0][1] as RequestInit).body)) as { tools: unknown[] };
    expect(request.tools).toEqual([{ googleSearch: {} }]);

    // No way out to the public internet: the forward fails, the citation keeps Google's address, and the next search does not wait for it again.
    const blocked = vi.fn(async (url: string | URL | Request) => { if (String(url).startsWith("https://generativelanguage.googleapis.com/")) return json(reply); throw new TypeError("fetch failed"); });
    vi.stubGlobal("fetch", blocked);
    expect((await searchWeb("What is the federal minimum wage?"))[0].url).toBe(redirect);
    expect(blocked).toHaveBeenCalledTimes(2);
    expect((await searchWeb("What is the federal minimum wage?"))[0].url).toBe(redirect);
    expect(blocked).toHaveBeenCalledTimes(3);
  });
});

describe("search status for the timings and the answer", () => {
  it("reads the status from a result, and reads an abandoned wait as a timeout", () => {
    expect(searchStatusOf(searched([], "no_results"), true)).toBe("no_results");
    expect(searchStatusOf(searched([{ a: 1 }], "ok"), true)).toBe("ok");
    expect(searchStatusOf([], true)).toBe("timeout");
    expect(searchStatusOf([{ a: 1 }], true)).toBe("ok");
    expect(searchStatusOf(searched([], "no_results"), false)).toBe("not_requested");
    // The status rides along without changing what the list is.
    expect(searched([1, 2], "ok", true)).toEqual([1, 2]);
    expect(JSON.stringify(searched([1], "ok"))).toBe("[1]");
    expect(searched([], "filtered", true).retried).toBe(true);
  });
  it("records the statuses in the timings", () => {
    const timings: Record<string, number> = { web_sources: 0 };
    recordSearchStatus(timings, { web: "filtered", research: "not_reachable", webRetried: true });
    expect(timings).toEqual({ web_sources: 0, web_status: "filtered", research_status: "not_reachable", web_retried: 1 });
  });
  it("classifies failures", () => {
    expect(failureStatus(new DOMException("timed out", "TimeoutError"))).toBe("timeout");
    expect(failureStatus(Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNREFUSED" } }))).toBe("not_reachable");
    expect(failureStatus(Object.assign(new Error("Vertex AI failed with 429"), { status: 429 }))).toBe("error");
    expect(failureStatus(new Error("unexpected"))).toBe("error");
    expect(["disabled", "not_reachable", "timeout", "limit_reached", "error"].every(status => searchNotCompleted(status as never))).toBe(true);
    expect(searchNotCompleted("no_results")).toBe(false);
    expect(searchNotCompleted("filtered")).toBe(false);
  });
  it("has the answer say plainly that the outside check did not happen, only when the person asked for one", () => {
    const asked = "What is the current federal poverty guideline for a household of four? Please verify with a current source.";
    expect(webUnavailableGuidance("not_reachable", asked)).toContain("I could not complete a web search for this just now");
    expect(webUnavailableGuidance("timeout", asked)).toContain("I could not complete a web search for this just now");
    expect(webUnavailableGuidance("filtered", asked)).toContain("A web search for this did not return a source I could cite");
    expect(webUnavailableGuidance("no_results", asked)).toContain("Begin the answer with this one sentence");
    const ordinary = webUnavailableGuidance("no_results", "How can I open a team meeting so quieter people speak?");
    expect(ordinary).toContain("Do not claim that current facts were verified");
    expect(ordinary).not.toContain("Begin the answer");
    expect(researchUnavailableNote("not_reachable", "What does published research say about interpreter use?")).toContain("I could not search published research just now");
    expect(researchUnavailableNote("no_results", "What does published research say about interpreter use?")).toContain("did not return studies I could cite");
    expect(researchUnavailableNote("not_reachable", "Does implicit bias training work?")).toBe("");
  });
});

describe("OpenAlex says why it returned nothing", () => {
  const env = { ASK_RESEARCH: "on" };
  const sleep = async () => {};
  const work = { id: "https://openalex.org/W1", doi: "https://doi.org/10.1000/example", display_name: "Interpreter use and outcomes", publication_year: 2020, type: "article", cited_by_count: 10,
    authorships: [{ author: { display_name: "A Author" } }], primary_location: { source: { display_name: "Journal" } }, open_access: { is_oa: false, oa_url: null },
    abstract_inverted_index: Object.fromEntries("Professional interpreters were associated with fewer errors and better comprehension in this review of published studies of clinical care".split(" ").map((word, i) => [word + i, [i]])) };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  let log: ReturnType<typeof vi.spyOn>;
  const last = () => JSON.parse(String(log.mock.calls.at(-1)?.[0]));
  beforeEach(() => { resetResearchState(); log = vi.spyOn(console, "info").mockImplementation(() => {}); });
  afterEach(() => vi.restoreAllMocks());

  it("tells found, nothing found, not reachable, out of time, refused, over the allowance, held back and switched off apart", async () => {
    const found = await searchResearch("interpreter health outcomes", { fetch: (async () => json({ results: [work] })) as never, env, sleep });
    expect(found).toHaveLength(1);
    expect(found.status).toBe("ok");
    expect(last()).toMatchObject({ event: "ask_research_search", outcome: "ok", status: "ok", http_status: 200, found: 1 });

    expect((await searchResearch("obscure topic nobody studied", { fetch: (async () => json({ results: [] })) as never, env, sleep })).status).toBe("no_results");
    expect(last()).toMatchObject({ outcome: "ok", status: "no_results", found: 0 });
    // The same query again within the cache window is still "nothing found", not a failure.
    expect((await searchResearch("obscure topic nobody studied", { fetch: (async () => { throw new Error("not called"); }) as never, env, sleep })).status).toBe("no_results");

    const down = async () => { throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ENETUNREACH" } }); };
    const unreachable = await searchResearch("plain language notices", { fetch: down as never, env, sleep });
    expect(unreachable).toEqual([]);
    expect(unreachable.status).toBe("not_reachable");
    expect(last()).toMatchObject({ outcome: "not_reachable", status: "not_reachable", reason: "ENETUNREACH", found: 0 });
    expect(JSON.stringify(log.mock.calls)).not.toContain("plain language");

    const slow = (_: string, init: RequestInit) => new Promise((_resolve, reject) => init.signal!.addEventListener("abort", () => reject(init.signal!.reason)));
    expect((await searchResearch("person centered planning", { fetch: slow as never, env, sleep, timeoutMs: 30 })).status).toBe("timeout");

    expect((await searchResearch("mentoring retention", { fetch: (async () => json({ error: "bad" }, 403)) as never, env, sleep })).status).toBe("error");
    expect((await searchResearch("Maria Lopez burnout", { fetch: (async () => json({ results: [work] })) as never, env, sleep })).status).toBe("filtered");
    expect((await searchResearch("peer support", { fetch: (async () => json({ results: [work] })) as never, env: { ASK_RESEARCH: "off" }, sleep })).status).toBe("disabled");

    expect((await searchResearch("team learning", { fetch: (async () => json({ reason: "daily_budget" }, 429)) as never, env, sleep })).status).toBe("limit_reached");
    // Once the allowance is spent the instance stops asking until midnight UTC.
    const untouched = vi.fn();
    expect((await searchResearch("reflective practice", { fetch: untouched as never, env, sleep })).status).toBe("limit_reached");
    expect(untouched).not.toHaveBeenCalled();
  });

  it("stops at the instance's own daily number", async () => {
    const fetch = vi.fn(async () => json({ results: [work] }));
    expect((await searchResearch("burnout supervision", { fetch: fetch as never, env: { ...env, OPENALEX_DAILY_LIMIT: "1" }, sleep })).status).toBe("ok");
    expect((await searchResearch("trauma informed practice", { fetch: fetch as never, env: { ...env, OPENALEX_DAILY_LIMIT: "1" }, sleep })).status).toBe("limit_reached");
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("which questions call for research, verification or neither", () => {
  it.each([
    "What does published research say about the effect of interpreter use on health outcomes?",
    "What does research say about plain-language notices?",
    "What does the research show about peer support for caregivers?",
    "Studies show that mentoring helps retention. Is that right?",
    "What do studies suggest about open office plans and concentration?",
    "According to research, does flexible scheduling reduce turnover?",
    "According to recent studies, how does housing stability affect employment?",
    "Is this approach to supervision evidence-based?",
    "Is there research on trauma-informed supervision?",
    "Is there any published research on respite care and caregiver stress?",
    "What have researchers found about telehealth for rural clients?",
    "What does the literature say about self-directed services?",
    "Has peer mentoring for new case managers been studied?",
    "Is motivational interviewing research-backed?",
  ])("searches published research for: %s", question => {
    expect(shouldSearchResearch(question)).toBe(true);
    expect(asksForResearch(question)).toBe(true);
  });

  it.each([
    "What does the DHS Equity Policy require before a decision?",
    "What is the procedure for requesting an interpreter?",
    "What evidence do I need to submit for an appeal?",
    "Who approves an exception to the training requirement?",
    "What are the current eligibility rules for Medical Assistance?",
    "How do I submit a research request form to the data team?",
    "Can I research a person's history in the case system?",
    "What is the deadline for the waiver renewal form?",
    "How do I study for the supervisor certification?",
    "According to the policy, who signs the contract?",
    "What does the bulletin say about the new rate?",
    "Help me plan a difficult conversation with my team",
  ])("does not search published research for: %s", question => expect(shouldSearchResearch(question)).toBe(false));

  it("knows when a question depends on an outside fact and when the person asked for it to be checked", () => {
    for (const question of [
      "What is the current federal poverty guideline for a household of four? Please verify with a current source.",
      "Look up the federal minimum wage.",
      "What does the Olmstead decision require of states?",
      "What does the Americans with Disabilities Act say about service animals?",
      "What is the latest IRS mileage rate?",
    ]) expect(asksForOutsideCheck(question)).toBe(true);
    for (const question of ["How can I open a team meeting so quieter people speak?", "Help me write a kind reminder to a colleague.", "What does person-centered practice mean?"]) expect(asksForOutsideCheck(question)).toBe(false);
    expect(asksToVerify("Please verify with a current source.")).toBe(true);
    expect(asksToVerify("Can you look it up?")).toBe(true);
    expect(asksToVerify("What does the Olmstead decision require of states?")).toBe(false);
    expect(asksToVerify("What is our current approach to listening sessions?")).toBe(false);
  });

  it("puts the question to the web a second time in different words, adding nothing the person did not write", () => {
    const again = reformulatedWebQuestion("What is the current federal poverty guideline for a household of four? Please verify with a current source.\n\n(The person is reading a page titled \"Income guidelines\".)");
    expect(again.startsWith("What is the current federal poverty guideline for a household of four?\n\nSearch again with different words.")).toBe(true);
    expect(again).toContain('(The person is reading a page titled "Income guidelines".)');
    expect(reformulatedWebQuestion("Look it up.")).toContain("Look it up.");
  });

  it("still keeps the web out of page-bound, fictional and attached-document questions", () => {
    expect(shouldSearchWeb("Summarize this lesson for me", { pagePath: "/r/example" })).toBe(false);
    expect(shouldSearchWeb("What does my document say about deadlines?", { attachment: true })).toBe(false);
    expect(shouldSearchWeb("In this fictional case, what should the supervisor do?")).toBe(false);
  });
});
