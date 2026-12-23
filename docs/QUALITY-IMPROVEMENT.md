# Shared quality improvement system

Owner authorization: November 26, 2026. Gary Banks approved ongoing quality checks, staff feedback, an owner improvement queue and evaluation-driven improvement across One DSD and One DHS, including advanced techniques. Gary remains the quarterly maintenance owner. Automated recommendations do not authorize rewriting policy, source publications, approved recordings, or community participation claims.

## Release scope

- Owner-only `/manage/quality`: health findings, evidence, source checks, structured feedback totals, evaluation comparisons, and recorded owner decisions.
- Structured voluntary feedback on resource usefulness and Ask; no questions, answers, attachments, names or employee identifiers are submitted. Aggregate signals identify review needs, not employee performance or cultural orientation.
- Bounded automatic background checks outside the Ask request path. Shared database lease prevents duplicate work across both applications. Owner can pause checks. No paid model calls from background monitoring.
- Structural metadata/index checks and bounded semantic duplicate candidates using existing embeddings. Similarity is a review lead, never automatic deletion. Review age creates a review reminder, not a claim of obsolescence.
- Publisher monitoring: safe public HTTP(S) only, pinned public DNS addresses, redirect revalidation, bounded response/time, separate blocked/transient/missing results; content fingerprints flag change without declaring it wrong. Existing original references are retained.
- Candidate-versus-current Ask evaluation CLI using synthetic questions for all eleven families and edge cases; structural and latency results are distinguished from human-reviewed factual and cultural quality. Evaluation reports do not automatically promote candidate code.
- Every proposed change and owner decision retains evidence and history. Accepted for work is distinct from implemented and verified. Existing resource revisions provide content rollback; code deployments retain Git rollback.

## Acceptance

Authorization tests for owner routes/actions; feedback schema and abuse limits; monitoring SSRF/redirect/size/time behavior; lease/concurrency; metadata and similarity findings on meaningful fixtures; paired evaluator regression detection; production TypeScript and builds; live route/download/Ask smoke tests; keyboard and mobile review of new controls. Demonstrate a completed quality run and an actual evidence-backed queue. Do not present a scaffold as a running system.

## Existing foundations

`lib/auth.ts` owner sessions; `app/manage` resource editing; `lib/kb/health.ts` read-only knowledge checks; Postgres `resources`, `passages` with HNSW embeddings, resource revisions/events; source repair policy under `data/editorial`; synthetic Ask evaluation scripts.

## References

- https://airc.nist.gov/airmf-resources/airmf/5-sec-core/
- https://www.w3.org/WAI/test-evaluate/

These references support monitoring, reviewed feedback, and human evaluation. They do not establish application conformance or outcomes.

## Operating the system

Open `/manage/quality` with the existing owner sign-in. Automatic inspections are due hourly; the process checks for work every 15 minutes and uses a shared lease. Each run rotates through up to 250 structural findings, 30 first-passage semantic samples and 48 publisher URLs (four requests concurrently, at most four entries per host). Coverage is incremental, not a claim that every source was checked today. The source register starts with the 11,928 URLs from the application audit plus published catalog source fields, then applies reviewed repairs and retirements.

The owner can pause future inspections; a running read-only inspection may finish. `QUALITY_AUTOMATION=off` disables background scheduling at deployment level. Checks use one separate database connection, statement/lock limits and no paid model requests. Source requests use public DNS pinning and validate each redirect; access restrictions and JavaScript shells are distinct from confirmed missing pages. Two separate missing checks are required before a dead-source finding is created. Fingerprints cover at most 512 KB plus publisher version headers, and are explicitly not a full-document freshness guarantee.

Feedback stores daily aggregate categories and page references for one year. It does not store questions, answers, attachments, names, employee identifiers or IP addresses. In-memory keyed network buckets limit abuse; counts are submissions, not unique people. Findings and review history remain available for maintenance evidence.

To compare Ask releases, run `npm run quality:compare -- --baseline https://current-app --candidate https://test-app --output output/quality-evaluation.json`. This makes 34 synthetic Ask requests, one at a time, and uses the application's existing model and spending controls. Import the completed JSON on the owner dashboard. The fixed 17-case suite covers eleven families plus brief answers, cross-role use, missing schedule evidence, actual participation, behavioral outcomes and a topic change. Same-endpoint comparisons are calibration only. The report alternates request order, reports paired latency changes and a descriptive bootstrap interval, checks citation references, and requires human review. It never promotes code automatically.

Owner findings record acceptance for work separately from verified resolution. Evidence changes can reopen dismissed findings; a still-present issue can reopen a resolved finding. Source counter changes alone do not override a dismissal. Publication, content edits and resource retirement use existing owner controls and retained revisions. Code changes continue through tests and versioned deployments.

## Each month: ten questions, and what changed

**1. Walk the ten questions.** `scripts/orchestrator/question-walk.mjs` types ten fixed test questions into search on both live applications, opens the page that should answer each one, and checks that the page finishes the question. It needs only Node, signs in nowhere, sends nothing to Ask and changes nothing. It looks at pages and waits, never at a person, and the questions are never taken from what anyone searched or asked.

Before a release:

    node scripts/orchestrator/question-walk.mjs --out output/walk-before

After it is live:

    node scripts/orchestrator/question-walk.mjs --out output/walk-after --before output/walk-before.json

The report lists, for each application, how many of the ten finish, where search offers the page, what is missing and how long each step took. Keep the `.json` file: this month's "after" is next month's "before". Keep the same ten questions in `question-walk.json`, so the months can be compared.

**2. Look at the feedback.** `/manage/quality` shows the last 30 days of "Help improve this page" totals. `/manage/inside-dsd` shows the ideas staff shared. Choose one or two pages to improve.

**3. Tell staff what changed.** On `/manage/inside-dsd`, under "Publish a follow-up", write a title and one or two plain sentences: what people said, and what is different now. It appears at once under "You said, we heard" on Inside DSD (`/one-dsd/amplify/inside-dsd`), newest first, on both applications, because they share one database. The heading stays hidden until the first update is published. Write about the theme. Leave out anyone's own words, and any total under ten.

## Review and approval dates

The section "Review and approval" on `/manage/quality` keeps one record for each item: when it was sent for review, when it was reviewed, whether it needed changes, and when it was approved. For a published library resource it also shows the publication date the library already holds. Review and approval are two separate actions with their own dates. The page lists what is waiting for each step and shows the middle wait in days for each step.

- **Owner only.** The page and every action ask for the owner sign-in first. The dates sit in their own table, `editorial_steps`, which is not joined to `resources`. No staff page, export, Ask answer, search result or public address reads it, and `tests/editorial-steps.test.ts` fails if one starts to. Staff never see when something was reviewed or approved.
- **Steps, not people.** The two roles are stored as `reviewer` and `approver`. There is no column for a name and no count for a person. If one person fills a role, the middle wait still describes the step.
- **It blocks nothing.** Items can be published with either step missing. Requiring approval would be a separate owner decision.
- **Shared.** Both applications use one database, so a record made in either one shows in both.
- **Corrections.** The latest step can be taken back and recorded again with the right date.

Migration `0025_editorial_steps.sql` creates the table. It adds one table and one index and touches nothing that exists, so a version that does not know about it is unaffected. It runs once, in the `db:migrate` step of `npm run deploy:prepare`, which only the One DHS service (`web`) runs before it deploys. Until then the section says that it is not set up yet and the rest of the page works. If the feature is ever removed, the table can stay unused or be dropped on its own.
