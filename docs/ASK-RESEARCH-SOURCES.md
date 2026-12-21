# Research sources for Ask

Ask can back an answer with published research. The owner asked for Google Scholar. Scholar has no API and does not permit automated searching, so the agreed source is OpenAlex (https://openalex.org), an open index of scholarly work. It works the same way in One DHS and One DSD.

## What was verified, December 4, 2026

Checked against OpenAlex's own documentation and one live request.

| Topic | What the documentation says | Source |
| --- | --- | --- |
| Endpoint | `GET https://api.openalex.org/works` with `search=`, `filter=`, `select=` and `per_page=` (default 25, maximum 100). | https://help.openalex.org/api/ and https://help.openalex.org/api/searching/ |
| Search | `search` covers title, abstract, keywords and, where indexed, full text. Adjacent words are joined with AND. Results come back by relevance, with a capped boost for citations. | https://help.openalex.org/api/searching/ |
| Fields | `select` takes root-level fields only (`open_access`, not `open_access.is_oa`). | https://help.openalex.org/api/selecting-fields/ |
| API key | Sent as `?api_key=` or as `Authorization: Bearer <key>`; "Both work identically." Ask uses the header so the key never appears in an address or a log. | https://help.openalex.org/api/authentication/ |
| Free allowance | Without a key: $0.10 of usage a day. With a free key: $1 a day. The budget resets at midnight UTC. A new account's first $1 is paced at $0.10 every 5 minutes. | https://developers.openalex.org/guides/authentication.md and https://help.openalex.org/access/pricing/ |
| Cost of a search | $1 per 1,000 calls ($0.001 each). List and filter calls cost $0.10 per 1,000; single records are free. So the free allowance is about 100 searches a day without a key and 1,000 with one. | https://help.openalex.org/api/searching/ |
| Per-second limits | 10 requests a second without a key (counted by IP address), 30 with a free key. | https://help.openalex.org/api/authentication/ |
| Over the limit | `429 Too Many Requests`. The body gives a `reason` (`requests_per_second`, `daily_budget`) or `error: not_enough_credits`; `Retry-After` gives the wait. Errors cost nothing. Retry 429 and 5xx with backoff; do not retry other 4xx. | https://help.openalex.org/api/authentication/ and https://help.openalex.org/api/errors/ |
| `mailto` and the polite pool | Retired. "This system has been replaced by API keys." "The `mailto` parameter is ignored." | https://help.openalex.org/api/deprecations/ |
| Old documentation | `docs.openalex.org` now redirects to `help.openalex.org`. | https://docs.openalex.org/how-to-use-the-api/rate-limits-and-authentication |

The February 13, 2026 change (API keys and usage-based limits) is described at https://blog.openalex.org/?p=3953 and https://groups.google.com/g/openalex-users/c/rI1GIAySpVQ. Those two pages were found in search results and were not read in full; the limits above come from the documentation pages in the table.

### Live request

December 4, 2026, from the build sandbox, with no key:

`GET https://api.openalex.org/works?search=psychological safety teams&per_page=3&select=id,doi,display_name,publication_year,type,cited_by_count,authorships,primary_location,open_access,abstract_inverted_index`

It returned HTTP 200 in about one second, with `meta.count` 689,034 and `meta.cost_usd` 0.001, and three works carrying every field Ask reads. The response headers included `x-ratelimit-cost-usd: 0.001` and `x-ratelimit-reset` (seconds to midnight UTC). The sandbox's shared outbound address reported a larger remaining allowance than the documented keyless $0.10, so that figure says nothing about production. The same request with `filter=type:article|review,is_retracted:false,has_abstract:true` also returned 200, and a request with a made-up key returned 401 `Invalid or missing API key`. The finished client was then run once end to end against the live API and returned four works with rebuilt abstracts.

## How Ask uses it

1. **When.** `shouldSearchResearch` in `lib/ask/search-policy.ts` decides. Research is searched when the person asks for it in so many words (research, studies, peer-reviewed, meta-analysis, evidence-based), or asks about evidence or whether a practice works and the question is not about a policy, rule, requirement, deadline, form or approval. It is not searched for a question about an attached document, for a question the reviewed DHS Equity Policy answers, or when `ASK_RESEARCH=off`.
2. **What is sent.** `researchQuery` builds up to eight lowercase topic words from the person's question, and from the question before it only when this one names no topic. The attachment, the page being read and its title are never used. Names (any capitalized word inside a sentence, and a sentence's first word when it reads as a name), email addresses, links, anything containing a digit and quoted wording are left out. `isSafeResearchQuery` then accepts only two to eight plain lowercase words, and the client applies the same check again before it sends anything. A name typed entirely in lowercase cannot be recognized this way; the form's guidance to leave out names and case details still matters.
3. **The request.** `lib/ask/openalex.ts` asks for 20 journal articles and reviews with abstracts, not retracted, and keeps four, moving widely cited matches up. One request, a six-second limit (`ASK_RESEARCH_WAIT_MS`), and one more try after a 429 or 5xx.
4. **Limits.** Each server instance counts its own searches per UTC day: 80 without a key and 800 with one (`OPENALEX_DAILY_LIMIT` overrides this). A repeated query within 15 minutes is answered from memory. When OpenAlex reports the daily allowance is spent, the instance stops asking until midnight UTC. The count is kept in memory, so several instances each have their own; with more than one instance and no key, set `OPENALEX_DAILY_LIMIT` lower or add a key.
5. **Failure.** Slow, down, over the allowance or an unexpected reply all give no research, and Ask answers from the library and the web as before. The result now says which it was. One log line (`ask_research_search`) carries the `outcome`, a `status`, the HTTP status when there was one (`http_status`), a `reason` code for a failed request (for example `ENOTFOUND` or `ETIMEDOUT`) and the timing, never the query. The `status` also goes into the answer's timings as `research_status`: `ok`, `no_results` (OpenAlex answered and nothing matched), `not_reachable` (the request never got an answer: a network problem), `timeout`, `limit_reached` (the instance's daily number or OpenAlex's allowance), `filtered` (the query was held back), `disabled` or `error` (OpenAlex refused or sent something unexpected). The writer is told not to imply that studies were checked, and when the person asked for research in so many words the answer says in one sentence that the search could not be run, or that it found no studies it could cite.
6. **In the answer.** Each study reaches the writer as a passage titled "Research: …" with its authors, year and journal, and the note that only the abstract was read. The instructions (`RESEARCH_GUIDANCE` in `lib/ask/compose.ts`) require a citation, a plain statement that only abstracts were read, a distinction between one study and a body of evidence, no overstatement, and that policy and the program's own resources come first for policy questions.
7. **On the page.** A cited study appears under Sources like any other source, marked "(research)", linked to its DOI (`https://doi.org/…`) or, without one, its OpenAlex record, with authors, year and journal, an "Open access" link when OpenAlex lists a free full text, and the abstract under "Supporting excerpt". There are no inline citation numbers.

Nothing about the question, the query or the results is stored. The existing Ask safeguards are unchanged: research runs only inside `ask()`, behind the same route checks, and only when the answer service is configured.

## Settings

| Variable | Purpose |
| --- | --- |
| `OPENALEX_API_KEY` | Optional. A free key from https://openalex.org/settings/api-key raises the daily allowance from $0.10 to $1. Picked up when set. |
| `OPENALEX_MAILTO` | Optional contact address, sent in the `User-Agent` header as a courtesy. OpenAlex no longer uses it for limits. |
| `OPENALEX_DAILY_LIMIT` | Optional. Searches per server instance per UTC day. Default 80 without a key, 800 with one. |
| `ASK_RESEARCH` | `off` turns research searches off. Default on. |
| `ASK_RESEARCH_WAIT_MS` | How long an answer waits for research. Default 6000. |

## What the server has to be able to reach

`api.openalex.org` over HTTPS, from the application server itself. Nothing else is involved: the request does not go through the AI provider. A server that cannot reach the public internet gets `research_status: not_reachable` on every research question, and a server that shares its outbound address with many others and has no key can find the keyless allowance already spent (`limit_reached`), because OpenAlex counts keyless use by address. `OPENALEX_API_KEY` (free) removes the second problem; only the host's network settings remove the first. See "Outside access for Ask" in `deploy/google/README.md`.

On December 20, 2026 the Railway site returned four studies for each research question asked (`outcome: ok`, about 0.8 seconds). The Google Cloud Run site returned none for any of them (`research_requested: 1`, `research_sources: 0`). Each of those empty results arrived in under three seconds, well inside the six-second wait, so the request was answered or refused quickly rather than lost in a network with no way out; a spent keyless allowance on a shared address is the more likely cause. The log line for those searches (`ask_research_search`) says which it is.

## Limits to keep in mind

- OpenAlex indexes journal articles, reviews, preprints and more. Ask asks for articles and reviews, but OpenAlex does not state whether a given work was peer reviewed, so the writer is told not to vouch for a study beyond its publication details.
- Only abstracts are read. An abstract can leave out methods and limits that matter.
- Four studies are a sample of what matched a few words, not a literature review.
