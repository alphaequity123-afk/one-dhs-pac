# Shared application experience — November 26, 2026

One DSD is the Disability Services Division experience within the wider DHS program. One DHS retains its agency identity while making DSD learning available under the division. Division participation programs must not be presented as agency-wide arrangements.

## Implemented reconciliation

- Identical shared header implementation and relative navigation order. Across DHS / Begin with equity and community destinations retain explicit application-specific context.
- Native One DSD Workplace landing page in both applications, using the same curated catalog references and published database records.
- Native everyday practice route in both applications; existing reflection, book-practice and project-practice routes remain local.
- DHS Workplace breadcrumb returns to the Disability Services Division area. The area links to Workplace.
- Workplace appears in both footers. DHS keeps its own header and footer on the native page.
- DSD participation links from DHS explicitly open the focused DSD application; no reliance on the legacy fallback for these links. All seven division destinations were HTTP 200 during verification.
- The old Water course collection is removed from the division area’s curated collection list. The current reflection remains in Workplace.

## Findings and next priorities

The live DHS Workplace route returned 404 before this change, with a mixed legacy identity; its project-practice child worked. This is a route-ownership issue, not a missing learning resource. Native route ownership resolves this journey.

The main-content Workplace DOM contained 136 links, including collapsed supplementary resources. This is not 136 simultaneously visible choices. Evaluate task success before reducing useful content; prioritize the first choices and retain progressive disclosure.

Retrieval implementations differ across deployment branches. Consolidate publication/retirement checks, source identity and timing instrumentation behind a shared contract in a separately evaluated change. Current hybrid keyword/vector retrieval is already present; a new vector database is not justified by this inspection.

The current paired quality suite contains 17 synthetic cases covering eleven families and selected edge cases. Expand with expected-source judgments, ambiguous follow-ups, source conflicts and service failures. Structural citation validity alone does not establish claim support.

Longer term, package shared navigation, resource schemas and retrieval policy from one maintained source. Preserve application configuration and contextual content. Do not indiscriminately merge branches with distinct policy and presentation behavior.

## Verification boundary

TypeScript checks and targeted Workplace/discovery/project-practice tests cover both applications. Deployment and live journey checks are required before reporting the repair live. This is a focused consistency release, not a complete content audit or accessibility conformance assessment. The personal January 2027 consultation guide remains outside both applications.
