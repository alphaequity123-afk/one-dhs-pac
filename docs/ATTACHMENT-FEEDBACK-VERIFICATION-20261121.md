# Attachment and practice-feedback verification — 21 November 2026

## Result

The live document attachment service passes the tested formats and rejection paths. A real same-origin handoff defect was reproduced on the One DSD front door and repaired locally in the separate legacy service checkout. No application was deployed and no paid model calls were made.

## Attachment service

Endpoint: `https://dsd-web-production-3080eb48.up.railway.app/api/ask-attachment?for=ask`, forwarded to the configured legacy One DSD service.

Source inspection confirmed that TXT/PDF/DOCX/PPTX and tabular files are parsed locally. Image, audio and video extraction can call a paid provider and were excluded from live tests.

Seven tiny synthetic, nonconfidential documents passed: TXT, CSV, TSV, DOCX, XLSX, PPTX and PDF. Every response contained the expected fixture text and a no-store cache directive. Empty files returned 413, unsupported files 415, damaged DOCX 422, and an unrelated request origin 403. The initial test expected 400 for damaged DOCX; the parser intentionally uses 422 and the assertion was corrected.

A separate real-browser TXT upload confirmed that the extracted text reached the Ask request. That subsequent answer request was intercepted and answered with a synthetic fixture, so this validates the upload-to-Ask interface but not model answer quality. Temporary intake rate-limit bookkeeping is an expected service side effect; no resource content or application configuration was changed.

Evidence: `audit-output/attachment-service.json` and `audit-output/attachment-browser.json`.

## Live defect and local repair

On `/practice/measurement`, selecting Open in Ask on the DSD front door produced: “This view cannot carry notes to Ask. Copy the notes into Ask instead.” The legacy client generated an absolute agency-domain URL. Its same-origin guard correctly refused navigation because browser-tab notes would not transfer between domains.

The local legacy patch adds `practiceAskTarget`, which retains the current origin only when it exactly matches the configured `NEXT_PUBLIC_DSD_FRONT_DOOR_ORIGIN`. Existing same-origin agency navigation still works; unknown origins and non-Ask targets are refused. Both AskReviewHandoff and ResourceLearningOpportunity use it. A partial browser-storage failure in the resource exercise also clears its stale restore entry while retaining the current form inputs.

Patch location: `legacy-audit-source`, based on commit `1f1c60a988281e8713e3cc39eafb46687d5edb75` in `alphaequity123-afk/one-dsd-people-access-culture`. Four files changed: two components, the practice-review helper and its regression tests. Changes are uncommitted and unpushed.

## Workflow coverage

The actual patched legacy components and actual local AskForm were rendered in an isolated same-origin browser harness. Model and analysis responses were mocked; external requests and other mutations were blocked. The harness tests component integration, not a full legacy Next.js production build. An initial attempt to proxy the Next development page did not hydrate, so AskForm was rendered directly in the harness. The main resource workflow was additionally exercised in the actual local Next application.

Passed round trips:

- Measurement worksheet → review notes → Ask → feedback → restored worksheet, retaining learning-path and job-family context.
- Equity toolkit → mocked analysis → review notes → Ask → feedback → restored source text and analysis state.
- Legacy resource, source-reading and podcast exercises → Ask → feedback → restored original inputs.
- Main application's resource “Try this in your work” → Ask → feedback → restored task and next step.

The selected notes are available for review before an explicit Ask submission. Notes are not placed in the URL. Returned feedback and original inputs were checked after document navigation.

Failure recovery passed for notes over 50,000 characters, blocked outgoing storage, blocked feedback storage, retry after storage becomes available, and partial storage failure after a restore entry was written. No failed handoff navigated away or discarded the current input/answer.

All 13 general practice paths are published read/download checklists, not online note workspaces. Their DOCX download endpoints returned successful ZIP-format files. Their absence of editable controls is consistent with their source and page copy, not a failed interactive handoff. The unused PathClient component was not treated as a deployed workflow.

Five targeted helper regression tests pass, including exact DSD-origin routing, preserved agency routing, unknown-origin rejection and invalid-target rejection. `git diff --check` passes. The main app's preceding full suite remains 292 passing tests; this phase changed only the separate legacy service's application code.

Evidence: `audit-output/practice-inventory.json`, `practice-roundtrip.json` (live baseline failures), `local-practice-roundtrip.json`, `practice-recovery.json`, and `practice-downloads.json`. Reproduction scripts and the local component harness are under `audit-tools`.

## Release and remaining limits

The handoff correction requires a rebuild and deployment of the legacy service, with the exact DSD front-door public-origin variable available at build time. Deploying only the main `one-dhs-pac` app will not include this fix. Preserve the separate agency origin; the helper tests cover both origins.

After approval, deploy the legacy fix and repeat the DSD/agency browser handoffs against the deployed bundle. The current live DSD handoff defect remains until that deployment. A full legacy build/typecheck was not run from the sparse checkout.

Live image description, audio/video transcription, real analysis generation and model answer quality were not tested. Those require specifically authorized paid calls with call counts and cost estimates under the root CLAUDE.md. No claim of end-to-end model-quality verification is made.
