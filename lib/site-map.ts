import { currentUnit, type UnitId } from "@/lib/unit";

type Group = { title: string; links: Array<[string, string]> };

/**
 * Moved from the original One DSD app on 2026-12-07 and written for both sites. Owner decision 2026-11-22: the site
 * map mirrors the menu and lists only live pages. Every address listed is a page of this application.
 * The six goals sit under Start (BLUEPRINT.md, 2026-12-21): they are what the whole application works toward, not a
 * tool for one piece of work. On One DHS they keep the administration's name, since they are one administration's goals.
 */
export function siteMapGroups(unit: UnitId): Group[] {
  const dsd = unit === "dsd";
  return [
    { title: "Start", links: [["Home", "/"], ["Your work", "/work"], ["Begin with equity", "/start"], [dsd ? "Six goals and work plan" : "ADSA’s six goals and work plan", "/learn/equity-toolkit/goals"], ["How to use this site", "/user-guide"]] },
    { title: "Learn", links: [["Learn", "/learn"], ["Tools for your work", "/learn/tools"], ["Equity Analysis Toolkit", "/learn/equity-toolkit/resources"], ["Cultural Humility", "/learn/cultural-humility"], ["National CLAS Standards", "/learn/clas/course"], ["Ethnocultural Empathy", "/learn/ethnocultural-empathy"], ["Equity in everyday decisions", "/learn/equity-toolkit/curriculum"], ["People, Access and Culture in Practice", "/learn/equity-in-practice"], ["Disability services in practice", "/practice/disability"], ["Audio library", "/audio-library"]] },
    { title: "Leadership", links: [[dsd ? "One DSD Leadership" : "One DHS Leadership", "/learn/leadership"], ["Leading for equity", "/learn/leadership/leading-for-equity"], ["Leadership courses", "/learn/leadership/courses"], ["Simulations", "/learn/leadership/practice"], ["Areas of practice", "/learn/leadership/areas"], ["About this section", "/learn/leadership/about"], ["Hiring, welcome and belonging", "/learn/hiring-and-belonging"]] },
    { title: "Library and topics", links: [["Library", "/library"], ["Topics A–Z", "/topics"], ["Glossary", "/glossary"], ...(dsd ? [] : [["Across DHS", "/areas"]] as Array<[string, string]>)] },
    { title: "Communities", links: [
      dsd ? ["Minnesota Communities", "/minnesota-communities"] : ["Minnesota Communities", "/library?collection=minnesota-communities"],
      ["Prepare for a conversation", "/minnesota-communities/prepare"], ["Check your assumptions", "/minnesota-communities/assumptions"],
      [currentUnit(unit).calendar, "/calendar"], [dsd ? "One DSD Culture Calendar by month" : "DHS Culture Calendar by month", "/minnesota-communities/calendar"],
    ] },
    { title: "Prepare and review a piece of work", links: [["Home and community-based services", "/hcbs"], ["Equity questions for a waiver or HCBS policy change", "/hcbs/equity-questions"], ["Waiver Reimagine explained", "/hcbs/waiver-reimagine"], ["Policy and program analysis methods", "/practice/analysis-toolkit"], ["Structural equity analysis", "/equity-review/structural"], ["Plan a legislatively required working group", "/equity-review/working-group-plan"], ["Equity analysis for policy review", "/learn/equity-toolkit/policy-review"], ["Contracts and grants", "/work/contracts-and-grants"]] },
    { title: "Help and information", links: [["Support", "/support"], ["Ask a question", "/ask"], ["About", "/about"], ...(dsd ? [["Program charter", "/program-foundation"]] as Array<[string, string]> : [])] },
  ];
}

