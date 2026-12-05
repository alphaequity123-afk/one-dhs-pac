# One DSD systems and workflow audit — 21 November 2026

Status: local repairs and verification completed for the scope below. The application-wide audit is not complete and this is not a production release approval. No production database writes, deployment, paid model calls, or live attachment uploads were made.

## Knowledge graph and resource index

Read-only production metadata checks found 9,511 published resources, 60,085 passages, no published resource without passages, and no published passage without an embedding. These checks establish index presence, not wording accuracy or answer quality.

The published graph export has 12,765 connections, including parent/lesson relationships. Thirty-six research-based leadership courses lacked blocks, topics, competencies, role mappings and connections: 180 findings. The previous orphan check excluded resources without blocks and reported no problems.

Prepared local repairs:

- A leadership manifest and workforce/area mappings for all 36 courses, using existing topics and each course's stated audiences. Related links resolve through existing manifest identities, including legacy IDs.
- Migration 0008 includes unclassified records in orphan checks, rejects self-links as evidence of connectivity, recognizes published children, and prevents unpublished graph sources from generating recommendations.
- `npm run kb:audit -- --output reports/knowledge` creates health.json, resource-index.json and knowledge-graph.json in a repeatable-read, read-only transaction. It reads published metadata and passage counts, not resource bodies. Findings set a nonzero exit status.
- The export includes inherited topic/competency/role mappings for lessons. The audit deliberately works independently of the deployed orphan function.
- Missing link targets now make the block loader fail visibly.

A metadata-only rehearsal in isolated Postgres used all 9,511 published records and reduced the 180 graph findings to zero after applying the proposed 36 course mappings. It did not import real passage text or embeddings and did not change production.

The standalone local explorer at http://127.0.0.1:8962/explorer.html shows the production snapshot, including the gaps still present in production. It supports title/topic/competency search, collection and finding filters, resource details and neighboring graph nodes. It is an audit tool, not a new deployed application page.

## Indexing and workflow repairs

- Long sentences and unpunctuated text are split without silently dropping content after 1,700 characters. Stored production passages have not been rebuilt. After explicit approval, the read-only production comparison checked all 9,511 published resources. 9,510 matched the corrected builder. One lesson, “Recognize progress without declaring the conflict solved,” matched the old truncating builder: 13 stored passages versus 14 corrected passages, with six new or changed passage hashes. No production repair or embedding call has been made.
- Owner edits and keyword passages commit in the same transaction. Changed text clears stale vectors; unchanged text preserves them. Embedding outages or an unconfigured provider report pending semantic indexing instead of falsely reporting a failed save or complete index.
- Retrieval rejects unpublished parents and graph context roots.
- Home-to-Ask handoff waits for the carried question to render before submitting. Blocked browser storage preserves the question and reports recovery instructions.
- Ask requests have a bounded timeout. Incomplete streams retain the question and previous completed answers. Repeated URL parameters no longer pass arrays into the Ask form.
- Malformed preference cookies and Unicode session signatures are rejected without exceptions; invalid expirations are rejected; unconfigured owner controls decline login cleanly.

## Verification

- Full final Vitest run after media repairs: 292 passed across 69 files. The obsolete legacy-media assertion was replaced with mandatory checks for all 36 current recordings, exact transcript/caption wording, all 68 replacement redirects, and written fallbacks for the five retained legacy courses.
- TypeScript check: passed.
- Approved media integrity checks: passed, including the recorded core content, twelve guide videos and tutorials.
- New isolated Postgres regression test: passed. Covers orphan reporting, self-links, unpublished children/sources, metadata inheritance, exports, transactional passage replacement, vector preservation/invalidation and rollback.
- Manifest validation: 77 accepted blocks, no rejections. Workforce and area validation: 3,858 block items.
- Browser baseline: ten routes checked, no page errors and no automated WCAG A/AA violations detected. Role selection/clearing and four pages at 320px passed overflow checks. This is not a claim of complete accessibility conformance.
- Mocked browser recovery checks: blocked session storage; one-time home-to-Ask submission; incomplete stream and retry; attachment-service outage; repeated query parameters; explorer search/filter/details. Passed without paid API calls or uploads.

## Remaining work before a release

1. Production text-to-passage comparison completed after explicit user approval. The sole discrepancy is confirmed as the previous long-text truncation bug. Prepare a targeted reindex of that lesson for the approved release; six new or changed passages would need embeddings. The comparison processed text in memory and saved only discrepancy metadata in audit-output/index-content.json. Production data remains unchanged.
2. Legacy recording expectations resolved against the released 36-course collection. The five retained legacy courses (lo-32, lo-38, lo-42, lo-44 and lo-45) now retain the complete written lesson/conversation when recordings are absent, without rendering broken podcast players. Current course transcripts also remain available if files are missing, and runtime audio failures open the transcript. Browser checks passed for all five fallbacks, a real current recording load, a legacy redirect and a simulated audio failure. No recordings were generated or substituted.
3. Live document extraction and browser upload-to-Ask handoff now pass for the tested synthetic fixtures. Practice/feedback testing found and locally repaired a legacy-service origin-routing defect. See ATTACHMENT-FEEDBACK-VERIFICATION-20261121.md for six passing local round trips, recovery tests, the separate legacy release requirement, and excluded paid media/model tests.
4. Owner UI actions against a real isolated application database, complete legacy practice/feedback round trips, all outbound reference links and all media playback paths still need coverage. Current owner persistence checks exercise transaction behavior in isolated SQL fixtures.
5. Review and apply the SQL migration and manifests through the established release process. Check whether the shared database affects the DHS app as well as DSD. Do not push the dedicated DSD auto-deploy branch until approved. Do not run embedding/rebuild jobs with paid APIs without the explicit call-count and cost authorization required by the root CLAUDE.md.

Evidence is in the workspace audit-output directory: tests-final.txt, browser-baseline.json, workflow-browser.json, mapping-rehearsal.json, local-index-content.json, knowledge-baseline.json and the knowledge export directory. Application changes are preserved in both local-preview and dsd-source; neither has been pushed.


