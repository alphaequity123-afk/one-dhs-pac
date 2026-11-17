# Agency accessibility release — November 16, 2026

This update improves access to the internal One DHS People, Access and Culture application while retaining its approved banner, navigation, roles, pathways and source content. It does not establish or claim full accessibility conformance.

## Changes

- Ask provides concise status announcements, clear instructions and error recovery, keyboard submission without disrupting text composition, and explicit focus targets for answers and citations. Questions and previous answers remain available after a failed request.
- The existing five-second hero animation starts on request and respects reduced-motion preferences. Practice simulations move focus to the relevant feedback, next step, completion and restart; training feedback uses a persistent status region.
- Shared improvements include the skip destination, visible prose links, focus in forced-colors mode, enlarged-text form reflow, an accessible error boundary, and an internal accessibility help page linked from the footer.
- Learning and resource pages have clearer browser titles, a role-search reset that restores input focus, and more useful lesson headings and section links.
- Imported resource lists retain their numbering. Known source tables now have captions and row/column headers, including verified headers on continuation pages; source data values remain unchanged.
- Management forms use valid HTML structure and URL field semantics. Results have a table caption, and filters and search controls reflow with enlarged text.

The release also includes separately reviewed media-player and tutorial changes. Their asset and transcript evidence belongs with the media review and the application-wide release report.

## Verification recorded

- The complete agency test suite passed: **48 files, 195 tests**. Added resource-rendering and management-component coverage accounts for eight targeted tests; the full total also includes other team changes and nine regression cases for cached legacy work-area redirects.
- TypeScript checking and the final production build passed. The build's approved media, captions, transcript and release-hash checks passed.
- Seven targeted local production routes and two rendered management fixtures had no findings in the selected axe checks. At 200% root text size with increased line, letter, word and paragraph spacing, those pages had no document overflow; inspected controls retained a visible three-pixel focus outline in forced-colors mode.
- Role-search matching, empty results and reset focus passed. Ask keyboard checks covered initial and follow-up questions, answer/citation focus, request failure and retry. Simulation feedback/completion/restart and opt-in/reduced-motion hero checks passed.
- Local production hydration and session-backed return links from Ask were verified on both localhost and 127.0.0.1 origins, without browser page errors.

Detailed local receipts are held in the working review folder `accessibility-review-2026-11-16`: `agency-keyboard-results.json`, `agency-edge-results.json`, `hydration-diagnostic.json` and `agency-edge-scope.json`. The application-wide release report should add the final integrated route, pathway and live-environment receipts before reporting deployment validation.

## Scope and remaining verification

Automated checks and targeted browser inspections do not establish complete accessibility. No manual NVDA or JAWS testing was performed in this agency review. Enlarged text was simulated through CSS; it was not a full browser-zoom or assistive-technology matrix.

Management fixtures rendered the actual server components using mocked authorization, data and actions. No authenticated production management session or mutation was exercised. Ask interaction tests used controlled responses and do not establish the accuracy of live guidance. The broader integrated and live checks are recorded separately by the release owner.
