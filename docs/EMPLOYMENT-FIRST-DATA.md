# Employment First data in One DHS

Open `/work/equity-data?source=employment-first-data-dashboards` for the tables, the separate 14(c) reports, the Tableau map and the original files. The in-app controls use a local copy of the published aggregate tables. The Tableau view loads directly from its publisher and has its own controls.

## Source and coverage

Use the [DHS dashboard](https://mn.gov/dhs/partners-and-providers/news-initiatives-reports-workgroups/long-term-services-and-supports/employment-first/employment-first-data-dashboards/) and its [guidebook](https://mn.gov/dhs/partners-and-providers/news-initiatives-reports-workgroups/long-term-services-and-supports/employment-first/data-guidebook.jsp) together. The workbook IDs are the final numbers in the four download filenames.

| Workbook | Coverage | Fields |
| --- | --- | --- |
| 682672 | Statewide, 87 counties and three Tribal agencies | 15,093 earnings rows and 12,571 employer rows |
| 682673 | All Providers, No Day Service Provider and 329 named provider entries | 19,249 earnings rows and 16,020 employer rows |
| 667813 | 14(c) county and funding categories | 87 entries and a separate published total |
| 667814 | 14(c) providers | 59 entries and a separate published total |

The first two workbooks use state fiscal years 2022–2024, nine program choices and eight age selections. A group is keyed by its name, program, age and fiscal year. The earnings and employer worksheets have different denominators. Each pair of arrays preserves the original order of the measure columns, recorded in `data/program/employment-index.json`. Absent employer rows remain null. Never fill suppressed counts by subtraction or convert missing data to zero.

The two wage reports describe the same August 1, 2023 through June 30, 2024 period. Use their published total of 3,570 once. Keep the provider asterisks and the funding categories without an identified county. Do not join provider names to the employment workbook by similarity.

## Updating the tables

1. Download the four public Excel files from the DHS page into a separate working folder. Keep the published filenames. Compare periods, headers and definitions with the guidebook. Use only the aggregate sheets.
2. From the app root, run `python scripts/import-employment-first.py <folder>` with openpyxl installed. The import checks the expected schema, keys, counts and control totals. For a new release, review the reporting periods, labels, expected values, filenames, statewide Ask facts, copy and tests before updating those checks.
3. The importer writes the index and content-addressed JSON files under `public/data/employment-first`. Only files referenced in the current index are needed. Check the workbook hashes in the index and keep the files and index together.
4. Run `node node_modules/vitest/vitest.mjs run tests/employment-data.test.tsx tests/ask-metrics.test.ts` and the app TypeScript check. Compare a county, a provider, a withheld value and the statewide figures against DHS. Test keyboard navigation, mobile reflow, missing rows, failed loads and reset.

## Source access

The original automated result stays in `data/program/equity-sources.json`. Independent browser observations in `lib/program/browser-review.ts` appear at `/work/equity-data?access=limited`, in the directory and in Ask. A permission denial before navigation leaves the publisher’s sign-in requirement unknown. Update that entry only after the destination itself opens or returns a clear access prompt.
