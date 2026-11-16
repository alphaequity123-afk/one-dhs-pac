# Learning navigation

Implemented November 16, 2026 following the owner's role, work-need and sequence direction.

Learn offers role search, work-priority pathways, topic browsing and course search. The existing ten job families remain the common vocabulary shared with Your work. Familiar title terms are discovery aids rather than assertions of official classification; the source workforce brief explicitly marks some classifications, including Research Scientist, as inferred.

## Pathway curation

The eleven sequences in `lib/learning/paths.ts` use existing course objectives and descriptions. Each course has an explicit reason for its place in the sequence; every sequence ends with an existing guided practice. The order is suggested, not a prerequisite or completion requirement. All roles retain access to all courses.

| Work priority | Progression reviewed |
| --- | --- |
| Interpret evidence | Questions and denominators → question meaning and interpretation → evaluation plan |
| Write policy | Document purpose and obligations → comparative draft review → policy/form practice |
| Design services | Person-centered systems → design decisions and burdens → service planning |
| Hire fairly | Recruitment and selection criteria → structured hiring decisions → role/hiring planning |
| Support a team | Supervisory duties and escalation → practices for speaking up → team support |
| Lead change | Organizational commitments → implementation and review → evaluation planning |
| Communicate accessibly | Reader's task and meaning → usable document structure → meeting/training planning |
| Support choice | Person-centered practice → explanation of options → draft review |
| Review oversight | Consistent criteria and records → proportionate oversight design → decision analysis |
| Fund services | Opportunity and requirements → payment distribution and evidence → decision analysis |
| Engage communities | Participation and partnership → accessible contribution and response → engagement planning |

Course and lesson pages retain the pathway context in their links. Unpublished courses are not linked from a pathway. Your work now presents relevant paths first and retains its competency catalog in an expandable section; competency order follows the selected family's matrix rather than the presence of any deeply tagged resource.

## Catalog integrity

Counts and results use the same definition: published, top-level resources whose kind is course, including interactive training. Search matches course titles and summaries; filters and pagination remain in the URL. Family affects ranking, not visibility. Exact family authorship takes precedence in relevance ordering.

The source-level audit found 82 catalog classifications that differed from both the original course opening and the explicit level in its narrative. `data/workforce/learning-level-review.json` records the source identity and before/after metadata. `data/kb/decisions.json` applies the corrections through the normal importer, which also propagates the parent's level to lessons and preserves owner edits. Recorded teaching and source wording are unchanged.

## Language scope

The owner approved the revised Learn preview, then authorized applying its calm, warm, supportive and direct voice throughout the application. Navigation, role discovery and pathways are retained. The approved introduction is preserved in docs/WRITING-STANDARD.md and the standard is recorded in AGENTS.md.

Revisions cover Home, Learn, Your work, Library, Ask, Across DHS, area pages, the user guide, training guidance, owner sign-in and publication messages, unavailable-page recovery, and Ask's answer-writing instructions. Calendar guidance, clear playback controls, existing privacy qualifications, official names and source material were reviewed and retained where already appropriate. Recorded teaching and transcripts remain synchronized.

Connected DSD screens receive matching revisions in their separate local checkout, including Practice, My Work, learning paths, community guidance and support. Its exact-source matching protects later owner edits and original publications.

The owner approved production validation and publication on November 16, 2026. See docs/ASK-LIVE-VALIDATION.md for the live-service checks.
