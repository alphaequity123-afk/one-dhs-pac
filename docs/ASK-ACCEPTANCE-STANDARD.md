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

## Engineering references

- [OpenAI evaluation best practices](https://developers.openai.com/api/docs/guides/evaluation-best-practices): representative evaluation cases and human-calibrated assessment.
- [OpenAI latency optimization](https://developers.openai.com/api/docs/guides/latency-optimization): measure the user's wait and retain configurations that meet quality needs.
