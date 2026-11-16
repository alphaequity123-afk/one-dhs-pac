# One DHS agency integration

Owner authorization: November 15, 2026, including implementation, integration, review, deployment and live verification.

## Intended result

One DHS People, Access and Culture is the agency-wide application. Preserve its revised professional language, job-family and competency organization, knowledge graph, Ask, training versions, and administration structure. Bring in the approved original One DHS landing-page design and the two replacement Water We Swim In office images. Preserve the complete One DSD program within the agency application as a working example other administrations can explore and adapt.

DSD is a division within Aging and Disability Services, not the agency identity. Do not substitute an external link or a resource list for the complete functioning division program.

## Baseline and integration decisions

- Integration starts from new One DHS main at `863d78c`.
- Incorporate the eleven subsequent workforce, administration, training and landing-page commits from the existing development branch.
- Preserve main's removal of the Brief/Working/Full reading mechanism. The user requested professional language and role relevance, not automatic text shortening.
- Original One DHS design and replacement images come from `e495a95` in the original application.
- Existing owner edits and publication states must survive imports. Recorded speech, captions and transcripts remain bound to their approved releases.

## Completion evidence required

1. Design: matching approved landing-page composition, hero motion and reduced-motion fallback, task finder, cards, calendar, leadership entry and user guide; phone and desktop checks.
2. Agency structure: administration and division navigation; DSD nested correctly; complete working DSD tools and program, with a clear route back to the agency.
3. Knowledge base: resource inventory reconciliation; no lost retained material; validated family, competency and area mappings; connected resources and graph-supported Ask; matching page and retrieval text.
4. Language: every retained record and shared interface surface accounted for under the approved writing standard. Keep full reviews distinct from partial corrections, protected source text and pending work.
5. Function: meaningful tests of navigation, search, Ask, family and area selection, training interactions, downloads, media, accessibility, owner editing and publication rules.
6. Release: successful production build and preparation, migrations and imports verified, live route and media checks, rollback reference, and no unresolved critical failures.

## Verified starting point

- Integrated foundation: TypeScript check and 118 tests in 28 files pass.
- Knowledge-base build: 9,453 resources; all 75 block manifests accepted.
- Editorial coverage: 90 complete reviewed records; 9,363 records not yet fully accounted for by complete review. Protected recordings and partial corrections require separate handling; these counts are not a live-publication receipt.
- DSD tools still point to the separate DSD site and are not yet integrated.
- No integration deployment has been made.

The integration is unfinished until all completion evidence is recorded. A passing build or a batch of revised pages does not complete the project.

## Integration verification, November 16 UTC

- Added all 22 interactive training versions to the import, graph and workforce manifests. Their searchable readings preserve the generated transcripts exactly; all source links resolve. Role-specific versions retain explicit `written_for` metadata and receive a stronger ranking without hiding other material.
- Isolated database `pac_integration_20261116`: 9,547 records, 57,250 passages and 7,181 graph links. All 9,475 imported readings match their source text. All 76 blocks and 3,822 top-level items load; no missing items, untagged items or graph orphans remain. Every family has 3,822 mappings (38,220 total); 836 area relationships load.
- Keyword retrieval passes for all ten families and includes each family's own training version. A separate 256-vector sample verifies semantic retrieval and exact-vector matches across all ten families, without production writes or new model calls. This is a database retrieval check, not an end-to-end generated-answer evaluation.
- TypeScript and 127 unit tests pass. The agency production build passes with division routing configured. Approved recording and transcript checks pass.
- Local browser check: `/areas/dsd` opens the complete `/one-dsd` program on the same agency origin. Both Water modules load the approved office images, and the agency breadcrumb returns to the agency home. The DSD preview used source content; production owner overrides and live service integrations still require verification.
- The division zone uses its own `/dsd-static` assets and preserves its existing contextual Ask protocol under `/dsd-api/ask`. Shared agency routes remain owned by the agency app. Cross-zone links perform full document navigation.
- The latest two accepted full course reviews (Somali Minnesota brief and Cultural Broker as a Role) also need to be present in the division release; they are integrated in the companion DSD branch with exact source and asset checks.
- Editorial ledger now accounts for 9,475 records: 90 complete reviewed records and 9,385 pending full review. Existing partial corrections remain distinct. No additional full reviews are claimed by this integration work.

Deployment remains pending. The companion division production build, service configuration, mobile checks, generated-answer checks, owner editing, media/download checks and complete editorial rollout remain open.
