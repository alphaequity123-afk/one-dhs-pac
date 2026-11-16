# Learning navigation and application voice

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

## Editorial scope

The main application's Home, Learn, Your work, Library, Ask, user guide, area introductions and resource guidance, training-version guidance and unavailable state were reviewed. The application description and writing standard use the same calm, professional, supportive voice. Existing clear controls and legal/policy qualifications remain precise. The standard applies to future program-authored writing as well as this release; original sources and recorded instructional content require their own fidelity-aware review.

The division program supplies legacy Practice and other pages through a separate deployment. The selected pathway destinations were checked for availability; they remain owned by that program rather than duplicated in this application.

## Validation

Automated tests cover all ten families, familiar title searches, source-backed course destinations, all 82 metadata corrections, selected-path rendering, filter and page persistence, empty results and invalid parameters. An isolated local database was seeded from the repository import (no production credentials or records) to exercise the SQL and page rendering. All eleven paths and 31 distinct course/practice destinations responded successfully; topic counts matched results; 624 courses appeared exactly once across 26 pages. Responsive browser checks covered narrow and desktop layouts, role search, course/lesson context and role switching. The framework was updated to the available security patch, Next.js 16.4.6.
