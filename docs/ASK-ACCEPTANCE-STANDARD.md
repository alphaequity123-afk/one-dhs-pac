# Ask acceptance standard

Owner direction, November 26, 2026: staff may ask questions beyond their selected job family, the learning catalog, and the program's topic categories. Ask should help staff build understanding and confidence through useful answers. Role selection personalizes support; it is not an access restriction or a statement of authority.

## Coverage

Evaluate every configured job family, no selected family, cross-family questions, technology-partner work, and questions outside the catalog. The owner approved Technology partners as the eleventh family on November 26, 2026. Include MNIT and other technology partners without assuming DHS employment or delegated authority.

## Answer behavior

- Answer the question actually asked. Do not force an equity lesson into an unrelated task.
- Use relevant published resources and authoritative sources for local requirements. Distinguish evidence, general professional guidance, suggested applications, and unknown facts.
- Missing internal evidence is not a reason to abandon a useful question. Provide appropriate general guidance while avoiding invented local contacts, schedules, approval authority, or requirements.
- Preserve genuine follow-up context and recognize topic changes. Earlier generated answers are not evidence.
- Tailor examples to the stated work without assuming a person's identity, duties, competence, or decision authority.
- Cite sources that support the associated claims; a syntactically valid reference alone does not establish support.
- Preserve privacy, accessible interaction, and applicable safety protections. Open topic access does not imply unlimited factual knowledge or permission to disclose confidential information.

## Release evidence

Maintain synthetic, non-personal evaluation cases for each configured family and the additional coverage above. Include source lookup, policy application, complex workplace advice, multi-turn conversation, conflicting evidence, missing evidence, retired resources, attachment grounding, and dependency failures.

Measure retrieval relevance separately from answer usefulness and citation support. Record time to first visible answer and completion time, including retries and buffered responses. Compare repeated measurements and report median and tail latency; a single fast response is not a performance guarantee.

Use reviewed expected sources and explicit pass/fail criteria. Automated checks identify structural failures; content review establishes whether the answer is accurate, useful, and appropriately qualified. Test faster configurations against the same cases before changing production defaults. Do not collect real staff conversations to build this evaluation set.

## Canonical sources come first

Owner direction, December 20, 2026: canonical sources have salience over everything else, people must be able to retrieve them, and Ask speaks as the program's guide rather than only finding passages.

The register is `lib/ask/canonical-sources.ts`. It lists the DHS Equity Policy, the DHS Equity Analysis Toolkit, the 42 community briefs, the Tribal Nations guidance, Understanding into Action, the program charter, The Water We Swim In reflection and the named practice resources, with the names people use for each.

- A question that names a canonical source reads that resource directly by its slug and places it first, ahead of similarity results. Its own child pages may follow it and never replace it.
- A question about a community that does not say "brief" still has that community's brief among the first passages.
- A question about contacting, consulting or engaging Tribal Nations leads with the Tribal Nations guidance, and the answer defers to the Office of Indian Affairs and the Department of Human Services offices that handle Tribal relations and consultation.
- The writer is told which passages are canonical. They take precedence over other program pages and over the web when they address the question, and a disagreement is stated.
- The library search (`/api/search`) follows the same order.

The acceptance set is `evals/ask/canonical-retrieval.jsonl`: for every canonical source, at least one natural, synthetic question and the slug that must be returned. Each brief has a question that names it and a neutral question about a situation. `npm test` checks every case against a mocked database (`tests/ask-canonical-sources.test.ts`) and the read by slug against an in-memory Postgres (`tests/ask-canonical-database.test.ts`).

Check a running site with `npm run ask:canonical -- --base https://…`. It calls only the library search, one request at a time, writes a receipt to `output/` and fails when any case misses. Add `--probe-missing` to tell a ranking problem from a missing index entry. Add `--ask` only when a capped sample of paid answers is intended.

This set grows. Every retrieval miss found later, in review, in testing or reported by staff, is added to `evals/ask/canonical-retrieval.jsonl` as a synthetic question with its expected source before the fix is made. A case is never removed to make a run pass. A new canonical source is added to the register and to this set in the same change.

## External research has to be real

Owner direction, December 20, 2026: Ask is to be tested "when it requires external research", and that research is to be live.

Ask looks outside the program in two ways: the public web (at the AI provider) and published research (OpenAlex). Each search now says how it went, in the log, in the answer's `timings` (`web_status`, `research_status`, `web_retried`) and, when the person asked for an outside check or for research, in the answer itself:

| Status | Meaning |
| --- | --- |
| `ok` | Sources came back. |
| `not_requested` | The question did not call for this search. |
| `disabled` | The search is switched off, or the service has no key for it. |
| `not_reachable` | The search service could not be reached from the server (network). |
| `timeout` | The search did not finish in the time the answer waits for it. |
| `limit_reached` | The day's allowance for the search is spent. |
| `no_results` | The search ran and found nothing. |
| `filtered` | The search ran, but nothing it returned could be tied to a page, or the query was held back because it could have carried a personal detail. |
| `error` | The search service refused the request or sent something unexpected. |

- A statement from the web is kept only when the search ties it to a page. A page that was read is not evidence for a statement that cites nothing.
- The search is asked for specific findings from primary publishers (the body that sets the fact, the agency or organization that publishes it, peer-reviewed journals, recognized institutions). It is told which kinds of publisher to prefer; it is never confined to a list of websites.
- When a question that depends on an outside fact finds nothing, the search is tried once more in different words, only if the second try fits in the time the answer already waits for the web. Never more than once.
- When the person asked for verification or for research and the search could not be completed or found nothing, the answer says so in one plain sentence instead of answering as if it had looked.

The acceptance set is `evals/ask/external-research.jsonl`, in three groups of synthetic questions:

- `research`: the answer must cite at least one published study.
- `web`: the answer must cite at least one web page by its publisher's own address, not a search engine's forwarding address.
- `none`: Ask must not search outside: questions about the page being read, fictional cases, the program's own framework and readings, questions the DHS Equity Policy answers, and wording that could carry a person's name.

`npm test` checks every case against what Ask decides before any search runs (`tests/ask-external-eval-set.test.ts`), replays provider replies in the shapes OpenAI and Google send (`tests/ask-external-research.test.ts`) and runs the live runner against a stand-in site (`tests/ask-external-grade.test.ts`). None of these makes a paid call.

Check a running site with `npm run ask:external -- --base https://… [--limit N]`. **Each question is a paid answer on that site**, so the run asks 10 by default, spread across the three groups, and prints the number before it starts. It asks one question at a time with a pause, writes a receipt to `output/` (question, status, timings, each citation with its kind and address, pass or fail and why), requests every cited outside address once to see that it answers (a publisher that refuses automated requests, such as a 403, is listed and tolerated), and exits with a failure when any case fails. `--group research|web|none` and `--only <text>` narrow the run; `--no-links` skips the address check.

This set grows the same way as the canonical set: every external-research miss found later is added as a synthetic question before the fix is made, and a case is never removed to make a run pass.

## Engineering references

- [OpenAI evaluation best practices](https://developers.openai.com/api/docs/guides/evaluation-best-practices): representative evaluation cases and human-calibrated assessment.
- [OpenAI latency optimization](https://developers.openai.com/api/docs/guides/latency-optimization): measure the user's wait and retain configurations that meet quality needs.
