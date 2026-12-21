import { asksToVerify, asksForResearch } from "./search-policy";

/**
 * Why an outside search (the public web, or published research) gave what it gave. A search that comes back empty
 * says which of these happened, so the log, the timings and the answer can tell "nothing was found" from
 * "the search could not be run".
 *
 *   ok             sources came back
 *   not_requested  this question did not call for the search
 *   disabled       the search is switched off, or the service has no key for it
 *   not_reachable  the search service could not be reached from this server (network)
 *   timeout        the search did not finish inside the time the answer waits for it
 *   limit_reached  the day's allowance for the search is spent
 *   no_results     the search ran and found nothing for the question
 *   filtered       the search ran, but nothing it returned could be tied to a page, or the query was held back
 *                  because it could have carried a personal detail
 *   error          the search service refused the request or sent something unexpected
 */
export type SearchStatus = "ok" | "not_requested" | "disabled" | "not_reachable" | "timeout" | "limit_reached" | "no_results" | "filtered" | "error";

/** A list of sources that also says how the search went. It is still a plain array to everything that reads it. */
export type Searched<T> = T[] & { status?: SearchStatus; retried?: boolean };

export function searched<T>(items: T[], status: SearchStatus, retried = false): Searched<T> {
  // Not enumerable: the list still compares, copies and prints as the plain list of sources it is.
  return Object.defineProperties([...items] as Searched<T>, { status: { value: status }, retried: { value: retried } });
}

/**
 * How a search went, read from its result. A plain empty list with no status is what the answer holds when it stopped
 * waiting for a search that was still running, so that reads as a timeout.
 */
export function searchStatusOf(result: Searched<unknown>, requested: boolean): SearchStatus {
  if (!requested) return "not_requested";
  return result.status ?? (result.length ? "ok" : "timeout");
}

/** Whether a search failed to run at all, as opposed to running and finding nothing. */
export const searchNotCompleted = (status: SearchStatus) => status === "disabled" || status === "not_reachable" || status === "timeout" || status === "limit_reached" || status === "error";

/** What a thrown error says about why a search failed. */
export function failureStatus(error: unknown): SearchStatus {
  const e = (error ?? {}) as { name?: string; message?: string; status?: unknown; code?: unknown; cause?: { code?: unknown; name?: string } };
  const said = `${e.name ?? ""} ${e.message ?? ""} ${e.cause?.name ?? ""}`;
  if (/abort|timeout|timed out/i.test(said) || e.cause?.code === "UND_ERR_CONNECT_TIMEOUT") return "timeout";
  if (typeof e.status === "number") return "error";
  const code = String(e.code ?? e.cause?.code ?? "");
  if (/^(?:ENOTFOUND|ECONNREFUSED|ECONNRESET|ENETUNREACH|EHOSTUNREACH|EAI_AGAIN|EPIPE|ETIMEDOUT|UND_ERR_\w+)$/.test(code) || /fetch failed|network|socket|getaddrinfo/i.test(said)) return "not_reachable";
  return "error";
}
/** A short technical reason for the log: an error code or name, never the question. */
export function failureCode(error: unknown): string {
  const e = (error ?? {}) as { name?: string; status?: unknown; code?: unknown; cause?: { code?: unknown } };
  return String(e.code ?? e.cause?.code ?? (typeof e.status === "number" ? `http_${e.status}` : e.name ?? "unknown")).slice(0, 60);
}

/**
 * Puts how the two outside searches went into the answer's timings, next to the counts already there:
 * `web_status`, `research_status` and `web_retried`. The timings are sent with the answer, so a tester or the
 * acceptance run can see why a search came back empty without reading the server log.
 */
export function recordSearchStatus(timings: Record<string, number>, outcome: { web: SearchStatus; research: SearchStatus; webRetried?: boolean }): void {
  const record = timings as Record<string, number | string>;
  record.web_status = outcome.web;
  record.research_status = outcome.research;
  record.web_retried = outcome.webRetried ? 1 : 0;
}

const WEB_NOT_VERIFIED = "\nExternal research did not provide usable sources within the response window. Do not claim that current facts were verified. If the question needs current verification, say briefly what remains unverified and identify an appropriate official source to check.";

/**
 * What the writer is told when the web gave nothing. When the person asked for an outside check in so many words,
 * the answer has to say plainly, once, that the check did not happen, instead of answering as if it had looked.
 */
export function webUnavailableGuidance(status: SearchStatus, question: string): string {
  if (!asksToVerify(question)) return WEB_NOT_VERIFIED;
  const said = searchNotCompleted(status)
    ? "I could not complete a web search for this just now, so nothing here has been checked against a current outside source."
    : "A web search for this did not return a source I could cite, so nothing here has been checked against a current outside source.";
  return `${WEB_NOT_VERIFIED}\nThe person asked for an outside check. Begin the answer with this one sentence, in these or very similar plain words, and do not repeat it: "${said}"`;
}

/** The same for published research: said once, only when the person asked what research or studies show. */
export function researchUnavailableNote(status: SearchStatus, question: string): string {
  if (!asksForResearch(question)) return "";
  const said = searchNotCompleted(status)
    ? "I could not search published research just now, so what follows does not draw on studies I looked up."
    : "A search of published research did not return studies I could cite for this, so what follows does not draw on studies I looked up.";
  return `\nThe person asked what research shows. Begin the answer with this one sentence, in these or very similar plain words, and do not repeat it: "${said}"`;
}
