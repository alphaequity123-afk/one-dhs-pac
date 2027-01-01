import "server-only";
import { repairedSourceUrl } from "../kb/external-link-repairs";
import { vertexGroundedSearch, vertexSelected, VERTEX_MODELS } from "./vertex";
import { asksForOutsideCheck, reformulatedWebQuestion } from "./search-policy";
import { failureCode, failureStatus, searched, type Searched, type SearchStatus } from "./search-status";

/**
 * Ask searches the public web at the same time as the program's library (owner, 2026-12-01), so an answer can
 * use current facts, figures, laws and outside organizations as well as the program's own guidance.
 * The search runs at the AI provider (Google Search on Google Cloud, OpenAI web search elsewhere) and returns
 * short findings, each tied to the page it came from. Nothing is stored. ASK_WEB_SEARCH=off turns it off.
 *
 * Every search says how it went (`status`): sources found, nothing found, nothing that could be tied to a page,
 * not reachable, out of time, switched off, or refused. One log line per search carries that status and never
 * the question.
 */
export type WebFinding = { title: string; url: string; text: string };
export type WebSearchResult = Searched<WebFinding>;

export const webSearchEnabled = () => (process.env.ASK_WEB_SEARCH ?? "on").toLowerCase() !== "off";
const MAX_FINDINGS = 4;
const MAX_FINDING_CHARS = 1400;
/** One claim tied to one citation: longer text keeps its last whole sentences. */
const MAX_CLAIM_CHARS = 700;
const MIN_CLAIM_CHARS = 25;
/** How long the answer waits for the web (lib/ask/ask.ts reads the same setting). A second try has to fit inside it. */
const webWaitMs = () => Math.max(0, Number(process.env.ASK_WEB_WAIT_MS ?? 8000) || 0);
/** A second try is not started with less than this left. */
const MIN_RETRY_MS = 1500;

/** Government sites (federal, Minnesota and other states) come before any other source. */
export function isOfficialSource(href: string): boolean {
  try {
    const host = new URL(href).hostname.toLowerCase();
    return /\.(gov|mil|us)$/.test(host);
  } catch { return false; }
}
const officialFirst = <T,>(items: T[], href: (item: T) => string) =>
  items.map((item, i) => ({ item, i, rank: isOfficialSource(href(item)) ? 0 : 1 })).sort((a, b) => a.rank - b.rank || a.i - b.i).map(x => x.item);

/**
 * What the search is asked to do. It names the kinds of publisher to prefer and never a list of websites: Ask is
 * not confined to a fixed set of sites. Each finding has to be a specific statement followed by the page it came
 * from, because only a statement tied to a page is kept as evidence.
 */
export const WEB_INSTRUCTIONS = `Always search the web first, even when you think you know the answer, because figures, rates, dates and rules change every year. Search the public web for current, authoritative information that helps answer a question from a staff member of the Minnesota Department of Human Services.
- Prefer primary and official publishers: the government body, court or legislature that sets the fact; the agency or organization that publishes the program, plan or data; peer-reviewed journals; and recognized professional, community and research institutions. Use news coverage, commentary, blogs or a summary on another site only when no primary publisher's page can be found, and say so.
- When a government agency sets the fact (a guideline, wage, benefit amount, rule or deadline), find and cite that agency's own page that states it.
- Report specific findings, not a general summary. Write each finding as one or two plain sentences that state the fact itself: the figure, date, name, requirement or eligibility condition, exactly as the page states it, with the year or effective date it applies to.
- Cite the page each finding came from immediately after that finding. Leave out any statement you cannot tie to a page you found. A statement with no page after it is discarded.
- Say when sources disagree or a fact may have changed.
- Do not add a list of links, headlines, related news or further reading. Every page you mention must follow the finding it supports.
- Do not give advice, opinions or a final answer; another step writes the answer.
- If the question needs nothing from the web (for example it only asks about a page the person is reading), reply with the single word NONE.`;
/** Google's search does not write links into its reply, so it is asked to name the site after each finding as well. */
const GOOGLE_NAMING = `\n- After each finding, name in parentheses the site it came from, exactly as the search result shows it, for example (dol.gov).`;

/** The question as sent to the search, with the page title when the person points at what they are reading. */
export function webQuestion(question: string, pageTitle?: string): string {
  return pageTitle ? `${question}\n\n(The person is reading a page titled "${pageTitle.slice(0, 200)}".)` : question;
}

/**
 * A place in the search's reply that is tied to a page. A span covers the words the page supports (Google). A marker
 * covers only the link written after those words (OpenAI); `marker` says so when the covered text cannot show it.
 */
export type Cite = { url: string; title: string; start: number; end: number; marker?: boolean };
type Page = { url: string; title?: string };

/** A source's own address without tracking tags such as utm_source. */
export function cleanSourceUrl(href: string): string {
  try {
    const url = new URL(href);
    for (const key of [...url.searchParams.keys()]) if (/^utm_/i.test(key)) url.searchParams.delete(key);
    return url.href;
  } catch { return href; }
}
/** The same page under small differences in how its address is written: tracking tags, a text-highlight tag, a closing slash. */
function pageKey(href: string): string | null {
  try {
    const url = new URL(cleanSourceUrl(href));
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    const hash = url.hash.startsWith("#:~:") ? "" : url.hash;
    return `${url.hostname.replace(/^www\./, "").toLowerCase()}${url.pathname.replace(/\/+$/, "")}${url.search}${hash}`;
  } catch { return null; }
}

const INLINE_LINK = /\[([^\]\n]{1,300})\]\((https?:\/\/[^)\s]+)\)/g;
const HAS_WORDS = /[\p{L}\p{N}]/u;
/** PDF extraction can return a heading marker or a table tag in place of the page title. */
function citationTitle(raw: string): string {
  const title = raw.slice(0, 500)
    .replace(/&lt;|&#60;/gi, "<").replace(/&gt;|&#62;/gi, ">")
    .replace(/<\/?[a-z][^<>]*>/gi, " ").replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ").trim().replace(/^#{1,6}\s+/, "");
  return HAS_WORDS.test(title) && title.length <= 180 && !/[<>]/.test(title) ? title : "";
}
/** Markdown links that the search writes inline, such as ([mn.gov](https://...)), become their plain words. */
const plainText = (text: string) => text.replace(/\(\s*\[([^\]]+)\]\([^)]+\)(?:\s*[,;]\s*\[([^\]]+)\]\([^)]+\))*\s*\)/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
  .replace(/\*\*|__/g, "").replace(/(^|\s)[*•]\s+/g, "$1").replace(/\(\s*\)/g, "").replace(/\s+([.,;:])/g, "$1").replace(/\s+/g, " ").trim();
/** A line's own words, without the list mark or heading mark in front of them. */
const withoutLead = (text: string) => text.replace(/^[\s>]*(?:#{1,6}\s+|[-*•]\s+|\d{1,2}[.)]\s+)?/, "").replace(/^[\s.,;:)\]]+/, "").trim();
const NOT_A_SENTENCE_END = /(?:\b(?:U\.S|U\.K|e\.g|i\.e|vs|v|No|Sec|Stat|Subd|Minn|Mr|Mrs|Ms|Dr|St|Inc|Co|Jr|Sr|al|approx|Dept|Rev|Fed|Reg|Supp|Ch|Pt|Art)|\b[A-Z])\.$/;

/** Where sentences begin: after a line break, and after a full stop, question mark or exclamation mark that ends one. */
function sentenceStarts(text: string): number[] {
  const starts = [0];
  const end = /[.!?]["'”’)\]*]*\s+|\n+/g;
  for (let m = end.exec(text); m; m = end.exec(text)) {
    const at = m.index + m[0].length;
    if (m[0].startsWith(".") && NOT_A_SENTENCE_END.test(text.slice(Math.max(0, m.index - 12), m.index + 1))) continue;
    if (at < text.length) starts.push(at);
  }
  return starts;
}
/** The last whole sentences of a long claim, so a finding stays close to the citation that follows it. */
function lastSentences(claim: string, max: number): string {
  if (claim.length <= max) return claim;
  const from = sentenceStarts(claim).find(at => claim.length - at <= max);
  return from === undefined ? claim.slice(-max) : claim.slice(from);
}

/**
 * Turns a cited search reply into one finding per source: the statements that source supports, in order.
 *
 * A statement is kept only when the reply ties it to a page: by a citation the provider attached (`cites`), or by a
 * link the search wrote into its reply to a page it actually returned (`pages`). A visited page is not evidence for
 * an uncited statement, so a reply with no citation gives no findings, however many pages the search read.
 *
 * OpenAI writes the link after the statement, "…is $7.25 an hour. ([dol.gov](https://…))", and its citation covers
 * the link, not the statement. So for a link, the statement is the text before it on the same line, back to the
 * link before that. A line that only lists a link (a headline in a list of related news) is not a finding.
 */
export function findingsFrom(text: string, cites: Cite[], pages: Page[] = []): WebFinding[] {
  if (!text.trim() || /^\s*NONE\s*$/i.test(text)) return [];
  const titles = new Map<string, { url: string; title: string }>();
  const know = (href: string, title: string) => {
    const key = pageKey(href);
    if (key) {
      const known = titles.get(key);
      if (!known) titles.set(key, { url: cleanSourceUrl(href), title: citationTitle(title) });
      else if (!known.title) known.title = citationTitle(title);
    }
    return key;
  };
  type Mark = { start: number; end: number; key: string };
  const spans: Mark[] = [], markers: Mark[] = [];
  for (const cite of cites) {
    const key = know(cite.url, cite.title);
    if (!key) continue;
    const start = Math.min(text.length, Math.max(0, cite.start)), end = Math.min(text.length, Math.max(cite.end, start));
    const covered = text.slice(start, end).replace(INLINE_LINK, "");
    (cite.marker || !HAS_WORDS.test(covered) ? markers : spans).push({ start, end, key });
  }
  for (const page of pages) know(page.url, page.title ?? "");
  // Links written into the reply itself, to pages the search returned. They carry their own position, so a citation
  // whose position is missing or wrong still ties the statement to its page.
  for (const link of text.matchAll(INLINE_LINK)) {
    const key = pageKey(link[2]);
    if (!key || !titles.has(key)) continue;
    const start = link.index, end = start + link[0].length;
    if (!markers.some(mark => mark.key === key && mark.start < end && mark.end > start)) markers.push({ start, end, key });
  }

  const parts: Array<{ key: string; at: number; text: string }> = [];
  const keep = (key: string, at: number, raw: string) => {
    // Keep retired citations as boundaries so their words cannot slide into the next
    // source. A replacement link alone cannot establish what that page supports.
    const url = titles.get(key)!.url;
    if (repairedSourceUrl(url) !== url) return;
    const claim = plainText(lastSentences(withoutLead(raw), MAX_CLAIM_CHARS));
    if (claim.length >= MIN_CLAIM_CHARS && HAS_WORDS.test(claim)) parts.push({ key, at, text: claim });
  };

  // A span already covers the words it supports; it is widened to whole sentences.
  const starts = sentenceStarts(text);
  for (const span of spans) {
    const from = starts.filter(at => at <= span.start).at(-1) ?? 0;
    const to = starts.find(at => at >= span.end && at > span.start) ?? text.length;
    keep(span.key, from, text.slice(from, to));
  }

  // A marker follows the words it supports. Markers side by side, "([a](…), [b](…))", support the same words.
  markers.sort((a, b) => a.start - b.start || a.end - b.end);
  let lineStart = 0;
  let previousLine: { start: number; end: number; marked: boolean } | null = null;
  for (const line of text.split("\n")) {
    const lineEnd = lineStart + line.length;
    const inLine = markers.filter(mark => mark.start >= lineStart && mark.start < lineEnd);
    const clusters: Array<{ start: number; end: number; keys: string[] }> = [];
    for (const mark of inLine) {
      const last = clusters.at(-1);
      if (last && !HAS_WORDS.test(text.slice(last.end, mark.start))) { last.end = Math.max(last.end, mark.end); if (!last.keys.includes(mark.key)) last.keys.push(mark.key); }
      else clusters.push({ start: mark.start, end: mark.end, keys: [mark.key] });
    }
    for (const cluster of clusters) {
      while (cluster.start > lineStart && /[(\[\s]/.test(text[cluster.start - 1])) cluster.start--;
      while (cluster.end < lineEnd && /[)\]]/.test(text[cluster.end])) cluster.end++;
    }
    let from = lineStart;
    clusters.forEach((cluster, i) => {
      const next = clusters[i + 1]?.start ?? lineEnd;
      const before = text.slice(from, cluster.start);
      const after = text.slice(cluster.end, next);
      let claim = "", used = cluster.end;
      if (HAS_WORDS.test(withoutLead(before))) {
        claim = before.trimEnd();
        // "…12 weeks of leave ([mn.gov](…)). Benefits began…": the sentence ends after the link.
        if (!/[.!?:]["'”’)\]*]*$/.test(claim)) {
          const rest = /^.*?[.!?]+(?=["'”’)\]*]*(?:\s|$))/.exec(after)?.[0] ?? (clusters[i + 1] ? "" : after);
          claim += rest.replace(/^\s+(?=[.,;:!?])/, "");
          used = cluster.end + rest.length;
        }
      } else if (!HAS_WORDS.test(after) && clusters.length === 1 && previousLine && !previousLine.marked && !/^\s*(?:[-*•]|\d{1,2}[.)])\s/.test(line)) {
        // The link stands on its own line under the paragraph it supports.
        const above = text.slice(previousLine.start, previousLine.end);
        if (!/^\s*#/.test(above) && !/:\s*$/.test(above)) claim = above;
      }
      // Otherwise the line begins with the link: an entry in a list of links or headlines, which states nothing.
      if (claim) for (const key of cluster.keys) keep(key, cluster.start, claim);
      from = used;
    });
    if (line.trim()) previousLine = { start: lineStart, end: lineEnd, marked: clusters.length > 0 };
    lineStart = lineEnd + 1;
  }

  const bySource = new Map<string, string[]>();
  for (const part of parts.sort((a, b) => a.at - b.at)) {
    const kept = bySource.get(part.key) ?? [];
    const bare = (value: string) => value.replace(/[.!?]+$/, "");
    if (kept.some(text => text.includes(bare(part.text)))) { bySource.set(part.key, kept); continue; }
    bySource.set(part.key, [...kept.filter(text => !part.text.includes(bare(text))), part.text]);
  }
  return officialFirst([...bySource], ([key]) => titles.get(key)!.url).map(([key, kept]) => {
    const source = titles.get(key)!;
    let host = ""; try { host = new URL(source.url).hostname; } catch { /* checked above */ }
    return { url: source.url, title: (source.title || host).slice(0, 200), text: kept.join(" ").slice(0, MAX_FINDING_CHARS) };
  }).filter(finding => finding.text.length > 20).slice(0, MAX_FINDINGS);
}

/**
 * Where a reply names the site a finding came from, "(dol.gov)", and the search returned a page of that site, the
 * name counts as that finding's citation. Used only when the provider attached no citations of its own.
 */
export function namedSourceCites(text: string, pages: Array<Page & { domain?: string }>): Cite[] {
  const cites: Cite[] = [];
  const seen = new Set<string>();
  for (const page of pages) {
    let host = "";
    try { host = new URL(page.url).hostname; } catch { continue; }
    const names = [page.domain, /^[\w-]+(?:\.[\w-]+)+$/.test(page.title?.trim() ?? "") ? page.title!.trim() : "", GOOGLE_REDIRECT.test(page.url) ? "" : host]
      .map(name => (name ?? "").toLowerCase().replace(/^www\./, "")).filter(name => /^[\w-]+(?:\.[\w-]+)+$/.test(name));
    for (const name of new Set(names)) {
      if (seen.has(name)) continue;
      seen.add(name);
      const mention = new RegExp(`\\(\\s*(?:source:\\s*)?(?:https?://)?(?:www\\.)?${name.replace(/[.\\-]/g, "\\$&")}(?:/[^)\\s]*)?\\s*\\)`, "gi");
      for (const found of text.matchAll(mention)) cites.push({ url: page.url, title: page.title ?? name, start: found.index, end: found.index + found[0].length, marker: true });
    }
  }
  return cites;
}

/** What one search at the provider returned, and the counts that explain it in the log. */
type Attempt = { findings: WebFinding[]; status: SearchStatus; shape: { searches: number; pages: number; cites: number; chars: number; none: boolean } };
const statusOf = (findings: WebFinding[], shape: Attempt["shape"]): SearchStatus =>
  findings.length ? "ok" : shape.none || !shape.chars || (!shape.pages && !shape.cites) ? "no_results" : "filtered";

type OpenAIReply = { output?: Array<{ type: string; action?: { sources?: Array<{ url?: string; title?: string }> }; content?: Array<{ type: string; text?: string; annotations?: Array<{ type: string; url?: string; title?: string; start_index?: number; end_index?: number }> }> }> };

/** Reads an OpenAI Responses reply that used the web_search tool. */
export function openAiFindings(reply: OpenAIReply): Attempt {
  const part = (reply.output ?? []).filter(item => item.type === "message").flatMap(item => item.content ?? []).find(c => c.type === "output_text");
  const searches = (reply.output ?? []).filter(item => item.type === "web_search_call");
  const pages = searches.flatMap(item => item.action?.sources ?? []).filter((source): source is { url: string; title?: string } => Boolean(source.url));
  const text = part?.text ?? "";
  const annotated = (part?.annotations ?? []).filter(a => a.type === "url_citation" && a.url).map(a => ({ url: a.url!, title: a.title ?? "", start: a.start_index ?? 0, end: a.end_index ?? 0 }));
  // A citation's position should cover the link written for it. When the link is in the reply but not where the
  // position says (positions counted differently, or absent), the position is not trusted: the link itself, found in
  // the text, places the citation.
  const onItsLink = (cite: Cite) => { const covered = text.slice(cite.start, cite.end); return covered.includes(cite.url) && !HAS_WORDS.test(covered.replace(INLINE_LINK, "")); };
  const misplaced = (cite: Cite) => text.includes(cite.url) && !onItsLink(cite);
  const cites: Cite[] = annotated.filter(cite => !misplaced(cite));
  const shape = { searches: searches.length, pages: pages.length, cites: annotated.length, chars: text.length, none: /^\s*NONE\s*$/i.test(text) };
  // A visited page is not evidence for an uncited generated answer: with no citation and no link, nothing is kept.
  const findings = findingsFrom(text, cites, [...annotated.filter(misplaced), ...pages]);
  return { findings, status: statusOf(findings, shape), shape };
}

async function openAiSearch(input: string, timeoutMs: number): Promise<Attempt> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return { findings: [], status: "disabled", shape: { searches: 0, pages: 0, cites: 0, chars: 0, none: false } };
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ model: process.env.ASK_WEB_MODEL || "gpt-4.1-mini", instructions: WEB_INSTRUCTIONS, input, tools: [{ type: "web_search" }], tool_choice: "required", include: ["web_search_call.action.sources"], store: false, max_output_tokens: 1400 }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw Object.assign(new Error(`web search failed with ${response.status}`), { status: response.status });
  return openAiFindings(await response.json() as OpenAIReply);
}

const GOOGLE_REDIRECT = /^https:\/\/vertexaisearch\.cloud\.google\.com\/grounding-api-redirect\//;
type Forward = { address: string; unreachable: boolean };
async function readForward(uri: string, timeoutMs: number, fetcher: typeof fetch): Promise<Forward> {
  if (!GOOGLE_REDIRECT.test(uri)) return { address: uri, unreachable: false };
  try {
    const reply = await fetcher(uri, { redirect: "manual", signal: AbortSignal.timeout(timeoutMs) });
    void reply.body?.cancel().catch(() => {});
    const to = reply.status >= 300 && reply.status < 400 ? reply.headers.get("location") : null;
    if (!to) return { address: uri, unreachable: false };
    const address = new URL(to);
    if (!/^https?:$/.test(address.protocol) || address.username || address.password || address.hostname === new URL(uri).hostname) return { address: uri, unreachable: false };
    return { address: address.href, unreachable: false };
  } catch { return { address: uri, unreachable: true }; }
}
/**
 * Google names each page it used by a temporary address on its own site that forwards to the publisher and later
 * stops working. A citation has to keep working and show whose page it is, so the publisher's own address is read
 * from that forward. The publisher's page is not requested. When the forward cannot be read in time, the address
 * Google gave is kept, so the source is never lost.
 */
export async function publisherAddress(uri: string, timeoutMs = 4000, fetcher: typeof fetch = fetch): Promise<string> {
  return (await readForward(uri, timeoutMs, fetcher)).address;
}
/**
 * On a server with no way out to the public internet every forward fails, and waiting for each one would use up the
 * time the answer allows for the web. After a search in which none could be read, they are left alone for ten minutes.
 */
const forwards = { skipUntil: 0 };
const FORWARD_WAIT_MS = 1500;
const FORWARD_SKIP_MS = 10 * 60_000;
/** For tests: forget that the forwards could not be read. */
export function resetWebSearchState() { forwards.skipUntil = 0; }

/** Reads a Google grounded reply. `chunks` already hold the addresses to cite. */
export function googleFindings(reply: { text: string; chunks: Array<{ uri: string; title: string; domain?: string }>; supports: Array<{ start: number; end: number; text: string; chunks: number[] }>; queries?: number }): Attempt {
  // Google ties each supported passage of its reply to the pages behind it. The passage is found by its own words
  // where Google gives them; otherwise by its position, which lib/ask/vertex.ts has already turned from bytes into characters.
  const cites: Cite[] = reply.supports.flatMap(s => {
    const at = s.text ? reply.text.indexOf(s.text) : -1;
    const start = at >= 0 ? at : s.start, end = at >= 0 ? at + s.text.length : s.end;
    return s.chunks.map(i => reply.chunks[i]).filter(chunk => chunk?.uri).map(chunk => ({ url: chunk.uri, title: chunk.title || chunk.domain || "", start, end }));
  });
  const pages = reply.chunks.filter(chunk => chunk.uri).map(chunk => ({ url: chunk.uri, title: chunk.title || chunk.domain || "", domain: chunk.domain }));
  const shape = { searches: reply.queries ?? 0, pages: pages.length, cites: cites.length, chars: reply.text.length, none: /^\s*NONE\s*$/i.test(reply.text) };
  const findings = findingsFrom(reply.text, cites.length ? cites : namedSourceCites(reply.text, pages), pages);
  return { findings, status: statusOf(findings, shape), shape };
}

async function googleSearch(input: string, timeoutMs: number): Promise<Attempt> {
  const started = Date.now();
  const reply = await vertexGroundedSearch({ model: process.env.VERTEX_WEB_MODEL || VERTEX_MODELS.rerank(), instructions: WEB_INSTRUCTIONS + GOOGLE_NAMING, input, timeoutMs });
  const left = timeoutMs - (Date.now() - started);
  if (reply.chunks.some(chunk => GOOGLE_REDIRECT.test(chunk.uri)) && Date.now() >= forwards.skipUntil && left > 200) {
    const read = await Promise.all(reply.chunks.map(chunk => readForward(chunk.uri, Math.min(FORWARD_WAIT_MS, left), fetch)));
    const unread = read.filter(forward => GOOGLE_REDIRECT.test(forward.address)).length;
    if (unread) console.warn(JSON.stringify({ event: "ask_web_publisher_address_unread", unread, of: read.length }));
    const tried = read.filter((_, i) => GOOGLE_REDIRECT.test(reply.chunks[i].uri));
    if (tried.length && tried.every(forward => forward.unreachable)) forwards.skipUntil = Date.now() + FORWARD_SKIP_MS;
    reply.chunks.forEach((chunk, i) => { chunk.uri = read[i].address; });
  }
  return googleFindings(reply);
}

/** One search at the provider. Never throws: a failure comes back as a status. */
async function searchOnce(input: string, timeoutMs: number, provider: "google" | "openai", attempt: number): Promise<Attempt> {
  const started = Date.now();
  try {
    const found = provider === "google" ? await googleSearch(input, timeoutMs) : await openAiSearch(input, timeoutMs);
    console.info(JSON.stringify({ event: "ask_web_reply", provider, attempt, ...found.shape, kept: found.findings.length, status: found.status, ms: Date.now() - started }));
    return found;
  } catch (error) {
    const status = failureStatus(error);
    console.error(JSON.stringify({ event: "ask_web_reply", provider, attempt, status, reason: failureCode(error), ms: Date.now() - started }));
    return { findings: [], status, shape: { searches: 0, pages: 0, cites: 0, chars: 0, none: false } };
  }
}

/**
 * Never throws: when the web cannot be searched, the answer is written from the library alone, and the result says
 * why (`status`). When a question that depends on an outside fact finds nothing, it is put once more in different
 * words, provided the second search fits in the time the answer waits for the web. Never more than one second try.
 */
export async function searchWeb(question: string, timeoutMs = 25_000, options: { budgetMs?: number } = {}): Promise<WebSearchResult> {
  const started = Date.now();
  const provider = vertexSelected() ? "google" as const : "openai" as const;
  const finish = (attempt: Pick<Attempt, "findings" | "status">, retried: boolean) => {
    console.info(JSON.stringify({ event: "ask_web_search", provider, status: attempt.status, ms: Date.now() - started, found: attempt.findings.length, retried }));
    return searched(attempt.findings, attempt.status, retried);
  };
  if (!webSearchEnabled()) return finish({ findings: [], status: "disabled" }, false);
  const first = await searchOnce(question, timeoutMs, provider, 1);
  if ((first.status !== "no_results" && first.status !== "filtered") || !asksForOutsideCheck(question)) return finish(first, false);
  const spent = Date.now() - started, left = Math.min(options.budgetMs ?? webWaitMs(), timeoutMs) - spent;
  if (left < Math.max(MIN_RETRY_MS, spent)) return finish(first, false);
  const second = await searchOnce(reformulatedWebQuestion(question), left, provider, 2);
  return finish(second.findings.length ? second : first, true);
}
