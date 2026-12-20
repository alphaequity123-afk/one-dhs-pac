import "server-only";
import { vertexGroundedSearch, vertexSelected, VERTEX_MODELS } from "./vertex";

/**
 * Ask searches the public web at the same time as the program's library (owner, 2026-12-01), so an answer can
 * use current facts, figures, laws and outside organizations as well as the program's own guidance.
 * The search runs at the AI provider (Google Search on Google Cloud, OpenAI web search elsewhere) and returns
 * short findings, each tied to the page it came from. Nothing is stored. ASK_WEB_SEARCH=off turns it off.
 */
export type WebFinding = { title: string; url: string; text: string };

export const webSearchEnabled = () => (process.env.ASK_WEB_SEARCH ?? "on").toLowerCase() !== "off";
const MAX_FINDINGS = 4;
const MAX_FINDING_CHARS = 1400;

/** Government sites (federal, Minnesota and other states) come before any other source. */
export function isOfficialSource(href: string): boolean {
  try {
    const host = new URL(href).hostname.toLowerCase();
    return /\.(gov|mil|us)$/.test(host);
  } catch { return false; }
}
const officialFirst = <T,>(items: T[], href: (item: T) => string) =>
  items.map((item, i) => ({ item, i, rank: isOfficialSource(href(item)) ? 0 : 1 })).sort((a, b) => a.rank - b.rank || a.i - b.i).map(x => x.item);

const WEB_INSTRUCTIONS = `Always search the web first, even when you think you know the answer, because figures, rates, dates and rules change every year. Search the public web for current, authoritative information that helps answer a question from a staff member of the Minnesota Department of Human Services.
- Prefer official and primary sources: Minnesota and federal government sites, statutes and rules, courts, recognized community and professional organizations, and reputable research.
- When a government agency sets the fact (a guideline, wage, benefit amount, rule or deadline), find and cite that agency's own page; use any other site only when the agency's own page cannot be found.
- Report the relevant facts plainly in a few short paragraphs. Keep dates, figures, names, eligibility conditions and effective dates exactly as the sources state them, and say when sources disagree or a fact may have changed.
- Do not give advice, opinions or a final answer; another step writes the answer.
- If the question needs nothing from the web (for example it only asks about a page the person is reading), reply with the single word NONE.`;

/** The question as sent to the search, with the page title when the person points at what they are reading. */
export function webQuestion(question: string, pageTitle?: string): string {
  return pageTitle ? `${question}\n\n(The person is reading a page titled "${pageTitle.slice(0, 200)}".)` : question;
}

type Cite = { url: string; title: string; start: number; end: number };

/** A source's own address without tracking tags such as utm_source. */
export function cleanSourceUrl(href: string): string {
  try {
    const url = new URL(href);
    for (const key of [...url.searchParams.keys()]) if (/^utm_/i.test(key)) url.searchParams.delete(key);
    return url.href;
  } catch { return href; }
}
/** Markdown links that the search writes inline, such as ([mn.gov](https://...)), become their plain words. */
const plainText = (text: string) => text.replace(/\(\[([^\]]+)\]\([^)]+\)\)/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\s+([.,;:])/g, "$1").replace(/\s+/g, " ").trim();

/** Turns a cited search reply into one finding per source: the sentences that source supports, in order. */
export function findingsFrom(text: string, cites: Cite[]): WebFinding[] {
  if (!text.trim() || /^\s*NONE\s*$/i.test(text)) return [];
  const bySource = new Map<string, { title: string; parts: string[] }>();
  const sentenceAround = (start: number, end: number) => {
    const stop = text.lastIndexOf(". ", Math.max(0, start - 1)), line = text.lastIndexOf("\n", Math.max(0, start - 1));
    const from = Math.max(stop >= 0 ? stop + 2 : 0, line >= 0 ? line + 1 : 0);
    const stops = [text.indexOf(". ", end), text.indexOf("\n", end)].filter(i => i >= 0);
    const to = stops.length ? Math.min(...stops) + 1 : text.length;
    return text.slice(from, Math.max(to, end)).replace(/\s+/g, " ").trim();
  };
  for (const cite of cites) {
    let url: URL;
    try { url = new URL(cite.url); } catch { continue; }
    if (url.protocol !== "https:" && url.protocol !== "http:") continue;
    const key = cleanSourceUrl(url.href);
    const entry = bySource.get(key) ?? { title: (cite.title || url.hostname).slice(0, 200), parts: [] };
    const part = sentenceAround(Math.max(0, cite.start), Math.min(text.length, Math.max(cite.end, cite.start)));
    if (part && !entry.parts.includes(part)) entry.parts.push(part);
    bySource.set(key, entry);
  }
  return officialFirst([...bySource], ([url]) => url).map(([url, entry]) => ({ url, title: entry.title, text: plainText(entry.parts.join(" ")).slice(0, MAX_FINDING_CHARS) }))
    .filter(finding => finding.text.length > 20).slice(0, MAX_FINDINGS);
}

type OpenAIReply = { output?: Array<{ type: string; action?: { sources?: Array<{ url?: string; title?: string }> }; content?: Array<{ type: string; text?: string; annotations?: Array<{ type: string; url?: string; title?: string; start_index?: number; end_index?: number }> }> }> };

async function openAiSearch(input: string, timeoutMs: number): Promise<WebFinding[]> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return [];
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ model: process.env.ASK_WEB_MODEL || "gpt-4.1-mini", instructions: WEB_INSTRUCTIONS, input, tools: [{ type: "web_search" }], tool_choice: "required", include: ["web_search_call.action.sources"], store: false, max_output_tokens: 1400 }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`web search failed with ${response.status}: ${(await response.text()).slice(0, 200)}`);
  const reply = await response.json() as OpenAIReply;
  const part = (reply.output ?? []).filter(item => item.type === "message").flatMap(item => item.content ?? []).find(c => c.type === "output_text");
  const searched = (reply.output ?? []).filter(item => item.type === "web_search_call");
  const pages = searched.flatMap(item => item.action?.sources ?? []).filter(source => source.url);
  const cites = (part?.annotations ?? []).filter(a => a.type === "url_citation" && a.url).map(a => ({ url: a.url!, title: a.title ?? "", start: a.start_index ?? 0, end: a.end_index ?? 0 }));
  console.info(JSON.stringify({ event: "ask_web_reply", searches: searched.length, pages: pages.length, cites: cites.length, chars: part?.text?.length ?? 0, none: /^\s*NONE\s*$/i.test(part?.text ?? "") }));
  if (!part?.text) return [];
  const found = findingsFrom(part.text, cites);
  if (found.length || /^\s*NONE\s*$/i.test(part.text)) return found;
  // A visited page is not evidence for an uncited generated answer.
  return [];
}

const GOOGLE_REDIRECT = /^https:\/\/vertexaisearch\.cloud\.google\.com\/grounding-api-redirect\//;
/**
 * Google names each page it used by a temporary address on its own site that forwards to the publisher and later
 * stops working. A citation has to keep working and show whose page it is, so the publisher's own address is read
 * from that forward. The publisher's page is not requested. When the forward cannot be read in time, the address
 * Google gave is kept, so the source is never lost.
 */
export async function publisherAddress(uri: string, timeoutMs = 4000, fetcher: typeof fetch = fetch): Promise<string> {
  if (!GOOGLE_REDIRECT.test(uri)) return uri;
  try {
    const reply = await fetcher(uri, { redirect: "manual", signal: AbortSignal.timeout(timeoutMs) });
    void reply.body?.cancel().catch(() => {});
    const to = reply.status >= 300 && reply.status < 400 ? reply.headers.get("location") : null;
    if (!to) return uri;
    const address = new URL(to);
    if (!/^https?:$/.test(address.protocol) || address.username || address.password || address.hostname === new URL(uri).hostname) return uri;
    return address.href;
  } catch { return uri; }
}

async function googleSearch(input: string, timeoutMs: number): Promise<WebFinding[]> {
  const reply = await vertexGroundedSearch({ model: process.env.VERTEX_WEB_MODEL || VERTEX_MODELS.rerank(), instructions: WEB_INSTRUCTIONS, input, timeoutMs });
  const addresses = await Promise.all(reply.chunks.map(chunk => chunk.uri ? publisherAddress(chunk.uri) : ""));
  const unread = addresses.filter(address => GOOGLE_REDIRECT.test(address)).length;
  if (unread) console.warn(JSON.stringify({ event: "ask_web_publisher_address_unread", unread, of: addresses.length }));
  reply.chunks.forEach((chunk, i) => { chunk.uri = addresses[i]; });
  // Google ties each supported passage of its reply to the pages behind it.
  // Its positions count bytes, so each passage is found by its own text where Google gives it.
  const cites: Cite[] = reply.supports.flatMap(s => {
    const at = s.text ? reply.text.indexOf(s.text) : -1;
    const start = at >= 0 ? at : s.start, end = at >= 0 ? at + s.text.length : s.end;
    return s.chunks.map(i => reply.chunks[i]).filter(chunk => chunk?.uri).map(chunk => ({ url: chunk.uri, title: chunk.title, start, end }));
  });
  return findingsFrom(reply.text, cites);
}

/** Never throws: when the web cannot be searched, the answer is written from the library alone. */
export async function searchWeb(question: string, timeoutMs = 25_000): Promise<WebFinding[]> {
  if (!webSearchEnabled()) return [];
  const started = Date.now();
  try {
    const found = vertexSelected() ? await googleSearch(question, timeoutMs) : await openAiSearch(question, timeoutMs);
    console.info(JSON.stringify({ event: "ask_web_search", ms: Date.now() - started, found: found.length }));
    return found;
  } catch (error) {
    console.error("web search skipped", Date.now() - started, "ms", error instanceof Error ? error.message : error);
    return [];
  }
}
