/**
 * Former practice addresses (/practice/gp-1 … gp-13, /practice?topic=…). A value is a practice guide's id under
 * /practice/disability, or a full path when the former guide's purpose is served by another page.
 * gp-7 ("Work through an equity analysis") and gp-12 ("Start an Equity Pause", an initial equity check) open the
 * equity impact tools rather than the funding and rights guides (2026-12-07).
 */
export const practiceRoutes: Record<string,string> = {"gp-1":"service-design","gp-2":"service-design","gp-3":"outreach","gp-4":"leadership","gp-5":"orientation","gp-6":"accessible-hiring","gp-7":"/practice/analysis-toolkit?tool=equityia","gp-8":"communication","gp-9":"person-centered","gp-10":"funding","gp-11":"orientation","gp-12":"/r/equity-impact-questions-for-policy-budget-technology-and-procurement","gp-13":"communication","measurement":"data"};

/** The address a former practice id opens, or undefined when the id is not a former practice. */
export function legacyPracticeHref(id: string): string | undefined {
  if (!Object.hasOwn(practiceRoutes, id)) return undefined;
  const target = practiceRoutes[id];
  return target.startsWith("/") ? target : `/practice/disability/${target}`;
}
