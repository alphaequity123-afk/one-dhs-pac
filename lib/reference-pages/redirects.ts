/**
 * Step 6 of retiring the original application (docs/ONE-CODEBASE-PLAN.md): where the 2027 catalog already holds a
 * page's text, the old address opens the catalog record instead of a rebuilt page.
 *
 * - The five program-model stages are each one published record (collection "program-foundation").
 * - The equity baseline was a leaders-only page in the original application; its 41 data tables and its glossary
 *   are published records in the Library's "Equity data" collection.
 */
const PROGRAM_STAGES: Array<[string, string]> = [
  ["what-informs", "what-informs-our-work"],
  ["practice", "put-equity-into-practice"],
  ["resources", "tools-and-resources"],
  ["progress", "review-progress"],
  ["impact", "lasting-change"],
];

export const EQUITY_DATA_LIBRARY = "/library?collection=equity-data";
export const EQUITY_GLOSSARY = "/r/plain-language-glossary-for-the-equity-baseline";

export function referencePageRedirects() {
  return [
    ...PROGRAM_STAGES.map(([stage, slug]) => ({ source: `/program/${stage}`, destination: `/r/${slug}`, permanent: false })),
    { source: "/data/equity-baseline", destination: EQUITY_DATA_LIBRARY, permanent: false },
    { source: "/data/equity-baseline/glossary", destination: EQUITY_GLOSSARY, permanent: false },
    { source: "/data/equity-baseline/goal/:number", destination: EQUITY_DATA_LIBRARY, permanent: false },
  ];
}
