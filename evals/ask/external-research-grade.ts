/**
 * Grading for the external-research acceptance set (evals/ask/external-research.jsonl).
 *
 * Three groups of synthetic questions:
 *   research  the answer must cite at least one published study (a "research-" citation, from OpenAlex)
 *   web       the answer must cite at least one web page by the publisher's own address, not a search engine's
 *             forwarding address
 *   none      Ask must not search outside: page-bound questions, fictional cases, the program's own framework,
 *             questions the DHS Equity Policy answers, and wording that could carry a person's name
 *
 * The functions here only read what POST /api/ask returns (citations and timings). They make no request.
 */

export type Citation = { slug?: unknown; title?: unknown; sourceUrl?: unknown };
export type Expectation = { research_requested?: number; web_requested?: number; min_research_citations?: number; min_web_citations?: number; no_external_citations?: boolean; no_research_citations?: boolean };
export type ExternalCase = { id: string; group: "research" | "web" | "none"; question: string; screen?: { path: string; title: string }; expect: Expectation; why: string };
export type AskDone = { answer?: unknown; citations?: Citation[]; timings?: Record<string, number | string> };
export type CitedSource = { kind: "research" | "web" | "library"; slug: string; title: string; address: string | null };

/** Addresses that forward to a page instead of naming it. A citation has to show whose page it is. */
const SEARCH_REDIRECT = [
  /^vertexaisearch\.cloud\.google\.com$/i,
  /^(?:www\.)?google\.[a-z.]+$/i,
  /^(?:www\.)?bing\.com$/i,
  /^duckduckgo\.com$/i,
  /^r\.search\.yahoo\.com$/i,
  /^(?:www\.)?googleadservices\.com$/i,
];

export function isSearchRedirect(address: string): boolean {
  try {
    const url = new URL(address);
    if (!SEARCH_REDIRECT.some(host => host.test(url.hostname))) return false;
    // google.com/url?…, bing.com/ck/…, duckduckgo.com/l/?… and Google's grounding forwards.
    return /^vertexaisearch\./i.test(url.hostname) || /^\/(?:url|ck|l|aclk|search)\b/.test(url.pathname) || /^r\.search\./i.test(url.hostname);
  } catch { return false; }
}

/** "research", "web" or "library", from the citation's slug as Ask writes it. */
export function citationKind(citation: Citation | undefined): CitedSource["kind"] {
  const slug = String(citation?.slug ?? "");
  return /^research-\d+$/.test(slug) ? "research" : /^web-\d+$/.test(slug) ? "web" : "library";
}

/** The outside address a citation points to, or null for a page of the program's own library. */
export function citationAddress(citation: Citation | undefined): string | null {
  const address = typeof citation?.sourceUrl === "string" ? citation.sourceUrl : "";
  return /^https?:\/\//i.test(address) ? address : null;
}

/** One line per citation for the receipt. */
export function citationList(citations: Citation[] | undefined): CitedSource[] {
  return (citations ?? []).map(citation => ({ kind: citationKind(citation), slug: String(citation?.slug ?? ""), title: String(citation?.title ?? ""), address: citationAddress(citation) }));
}

/**
 * Pass or fail for one case, with every reason it failed. `done` is the final reply of POST /api/ask.
 * A missing timing counts as 0: the program's own framework is answered before any search is considered.
 */
export function gradeCase(entry: Pick<ExternalCase, "expect">, done: AskDone | null | undefined): { pass: boolean; why: string[] } {
  const why: string[] = [];
  const expect = entry.expect ?? {};
  const timings = done?.timings ?? {};
  const cited = citationList(done?.citations);
  const research = cited.filter(citation => citation.kind === "research");
  const web = cited.filter(citation => citation.kind === "web");
  if (!String(done?.answer ?? "").trim()) why.push("no answer came back");
  for (const name of ["research_requested", "web_requested"] as const) {
    if (expect[name] === undefined) continue;
    const got = Number(timings[name] ?? 0);
    if (got !== expect[name]) why.push(`${name} was ${got}, expected ${expect[name]}`);
  }
  if (expect.min_research_citations) {
    if (research.length < expect.min_research_citations) why.push(`cited ${research.length} published studies, expected at least ${expect.min_research_citations} (research search: ${timings.research_status ?? "status not reported"}, ${Number(timings.research_sources ?? 0)} found)`);
    for (const citation of research) if (!citation.address || !/^https:\/\/(?:doi\.org|openalex\.org)\//.test(citation.address)) why.push(`research citation ${citation.slug} has no DOI or OpenAlex address`);
  }
  if (expect.min_web_citations) {
    const named = web.filter(citation => citation.address && !isSearchRedirect(citation.address));
    if (named.length < expect.min_web_citations) {
      const forwarded = web.length - named.length;
      why.push(`cited ${named.length} web pages by the publisher's address, expected at least ${expect.min_web_citations}`
        + (forwarded ? ` (${forwarded} cited only by a search engine's forwarding address)` : "")
        + ` (web search: ${timings.web_status ?? "status not reported"}, ${Number(timings.web_sources ?? 0)} found${Number(timings.web_retried ?? 0) ? ", tried twice" : ""})`);
    }
  }
  if (expect.no_external_citations && (research.length || web.length)) why.push(`cited ${research.length + web.length} outside sources, expected none`);
  if (expect.no_research_citations && research.length) why.push(`cited ${research.length} published studies, expected none`);
  return { pass: why.length === 0, why };
}

/**
 * Which cases a run asks. Each question is a paid answer, so a run is capped; the cap is spread across the three
 * groups in turn, so a short run still covers each of them.
 */
export function selectCases<T extends { id: string; group: string }>(cases: T[], { limit = 10, group = "", only = "" }: { limit?: number; group?: string; only?: string } = {}): T[] {
  const wanted = cases.filter(entry => (!group || entry.group === group) && (!only || entry.id.includes(only)));
  const byGroup = ["research", "web", "none"].map(name => wanted.filter(entry => entry.group === name));
  const picked: T[] = [];
  for (let i = 0; picked.length < limit && byGroup.some(list => i < list.length); i++) for (const list of byGroup) if (i < list.length && picked.length < limit) picked.push(list[i]);
  return picked;
}

/**
 * What a check of a cited address means. Publishers that refuse automated requests (401, 403, 429 and some 405/406/999)
 * are listed and tolerated; a missing page, a server error or no answer at all is a failure.
 */
export function addressVerdict(status: number): "ok" | "blocked" | "failed" {
  if (status >= 200 && status < 400) return "ok";
  if ([401, 403, 405, 406, 429, 999].includes(status)) return "blocked";
  return "failed";
}
