import inventory from "../../data/workforce/programs-services.json" with { type: "json" };
import situations from "../../data/program/decisions.json" with { type: "json" };
import sources from "../../data/program/equity-sources.json" with { type: "json" };
import courses from "../../data/program/disability-courses.json" with { type: "json" };

/** Staff vocabulary shared by the compact header, ranked Search and the Library.
 * Accept specific names and aliases. Leave broad subject searches to the index. */
export const searchKey = (value: string) => value.toLowerCase().normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
type Destination = { title: string; href: string; excerpt: string; aliases: string[] };
function to(title: string, href: string, excerpt: string, ...aliases: string[]): Destination {
  return { title, href, excerpt, aliases: [...new Set([title, ...aliases].map(searchKey))] };
}
const chart = (id: string) => "/work/equity-data?source=" + id + "#agency-metric-" + id;
const mnchoices = "/work/equity-data?source=mnchoices-assessment-tracking-and-review";
const reporting = to("Annual reporting by providers that pay subminimum wages",
  "/r/annual-reporting-by-providers-that-pay-subminimum-wages-minnesota-statutes-256b",
  "Review the reporting policy and the linked Minnesota statute.",
  "14(c) subminimum wage reporting policy", "14(c) reporting policy", "subminimum wage reporting",
  "subminimum wages reporting policy", "subminimum wage reporting policy", "14c reporting requirements", "256B.4906");
const providerAccess = to("Managed care appointment availability", "/dsd-operations?work=managed#work",
  "Check which listed providers take the plan and can offer an appointment to a new patient.",
  "Medicaid providers accepting new patients", "medical assistance providers accepting new patients",
  "provider directory accuracy", "managed care provider directory", "Medicaid appointment availability");
const shortcuts = [
  reporting, providerAccess,
  to("Equity Analysis Toolkit", "/learn/equity-toolkit/resources", "Use the Scan or a full equity analysis.", "DHS equity scan", "equity analysis tool"),
  to("Minnesota Olmstead Plan", "/olmstead", "Explore goals, measures and agency responsibilities.", "Olmstead plan", "Olmsted plan", "Olmstead", "Olmsted"),
  to("16 leadership styles", "/learn/leadership?full=1#find-a-style", "Compare leadership styles and open the courses.", "leadership styles"),
  to("Program areas and work situations", "/work/programs", "Find a program or a work situation.", "work situations"),
  to("Data and dashboards", "/work/equity-data", "Explore dashboards, research and survey findings.",
     "data", "dashboards", "data dashboards", "equity data and dashboards", "data and research"),
  to("MnCHOICES assessment completion dashboard", mnchoices + "&topic=completion#completion",
     "Compare assessment timing across lead agencies and years.", "assessment completion dashboard", "MnCHOICES completion"),
  to("HEARD II community interviews", mnchoices + "&topic=interviews#interviews",
     "Read what people and staff said about getting home and community-based services.", "HEARD II", "HEARD 2", "HEARD II interviews"),
  to("Olmstead housing choice", "/olmstead?case=home-choice#decision", "Review housing preferences and the options people could actually choose.",
     "where to live Olmstead", "Olmstead where to live", "Olmstead housing", "Olmstead choosing where to live"),
  to("Community First Services and Supports (CFSS)", "/dsd-operations?program=cfss#program", "Explore Community First Services and Supports and related guidance.",
     "community first services and supports", "CFSS"),
  to("Brain Injury (BI) Waiver", "/dsd-operations?program=bi-waiver#program", "Explore Brain Injury Waiver services and program guidance.",
     "BI waiver", "brain injury waiver"),
  to("CADI waiver eligibility", "/r/community-access-for-disability-inclusion-waiver-policy-summary",
     "Review eligibility guidance and verify the current requirements.", "CADI eligibility", "eligibility for CADI waiver"),
  to("Waiver Reimagine", "/hcbs/waiver-reimagine", "Review the proposed changes and implementation status.", "waiver reimagined"),
  to("MinnesotaCare", "/dsd-operations?program=minnesotacare#program", "Find MinnesotaCare coverage information and program resources.",
     "minnesota care", "minneostacare", "minnesotcare", "minnesotacrae"),
  to("Office of Strategy and Solutions", "/dsd-operations?program=strategy-performance#program",
     "Find strategic planning, project management and performance responsibilities.", "Office of Strategy and Performance"),
  to("Housing Stabilization Services", "/dsd-operations?moved=7#office", "Review the benefit closure and next steps."),
  to("Language access", "/access-and-support#language", "Arrange language assistance or review the CLAS standards.",
     "language assistance", "LEP", "get an interpreter", "how to get an interpreter", "interpreter", "request an interpreter"),
  to("Employee accommodations", "/access-and-support#equal", "Find workplace accommodation guidance.",
     "employee accommodation", "reasonable accommodation", "reasonable accommodations", "workplace accommodations"),
  to("Conflict resolution", "/access-and-support#conflict", "Find help with workplace conflict.", "workplace mediation"),
  to("African American and Black Minnesotans", "/minnesota-communities/african-american", "Explore the brief and its course."),
  to("From Rondo to public life", "/minnesota-communities/african-american#community-life", "Open the separate community story.", "Rondo", "Rondo history"),
  to("Hmong Minnesotans", "/minnesota-communities/hmong", "Explore the brief, course and disability conversation.", "Hmong"),
  to("Somali Minnesotans", "/minnesota-communities/somali", "Explore the brief, course and disability conversation.", "Somali"),
  to("Accessible mental health services grants", "/dsd-operations?item=accessible-mental-health-services-grants#office",
     "Review funding and program connections.", "mental health grants"),
  to("School-linked behavioral health grants", "/dsd-operations?item=school-linked-behavioral-health-grants#office",
     "Review grant administration and service connections.", "behavioral health grants"),
  to("Equity work plan", "/learn/equity-toolkit/goals#equity-work-plan", "Connect a goal to a work plan.", "equity work plans"),
  to("Minnesota Council on Disability", "/work/equity-data?view=council", "Find Council guides, testimony and practice examples.",
     "MCD", "MN Council on Disability", "Minnesota Council on Disabilities", "MN Council on Disabilities"),
  to("Minnesota Department of Health", "/work/equity-data?view=health", "Explore public health data and reports.", "MDH"),
  to("Disability in practice", "/disability-courses/index.html", "Explore interactive disability courses.",
     "disability courses", "disability practice courses", "disability training", "disability learning"),
];
const sourceAliases: Record<string, string[]> = {
  "ltss-demographic-dashboard": ["LTSS", "LTTS dashboard", "LTSS dashboard", "LTSS demographics", "LTSS demographics by language"],
  "ltss-performance-dashboard-by-lead-agency": ["LTSS performance dashboard", "LTSS outcomes", "LTSS performance"],
  "direct-support-workforce-survey-2025": ["direct care workforce survey", "direct support workforce survey", "direct care workforce survey 2025"],
  "minnesota-population-estimates-race-and-ethnicity": ["State Demographic Center", "Minnesota State Demographic Center", "Minnesota population estimates"],
  "mnchoices-assessment-tracking-and-review": ["MnCHOICES", "MnCHOICES dashboard"],
  "employment-first-data-dashboards": ["Employment First", "employment first dashboard", "14(c) wage reports", "subminimum wages", "14c wage reports"],
  "comprehensive-aging-survey": ["aging survey", "comprehensive aging survey report"],
};
// Exact titles are derived from the published catalogs, including additions to either collection.
export const staffDestinations = [
  ...shortcuts,
  ...inventory.programs.map(p => to(p.name, "/dsd-operations?program=" + p.id + "#program", p.description)),
  ...situations.map(s => to(s.title, "/program/model?decision=" + s.id + "#decision-use", s.doNow)),
  ...sources.map(s => to(s.title, chart(s.id), s.metric, ...(sourceAliases[s.id] ?? []))),
  ...courses.map(c => to(c.title, "/disability-courses/index.html?course=" + c.id, c.summary, "disability training " + c.title, "disability course " + c.title)),
];
const names = new Map<string, Destination>();
for (const item of staffDestinations) for (const name of item.aliases) if (!names.has(name)) names.set(name, item);
export function staffDestination(q: string) {
  const key = searchKey(q);
  const named = names.get(key);
  if (named) return named;
  if (/\b(?:subminimum wages?|14 ?c)\b/.test(key) && /\b(?:polic(?:y|ies)|reporting requirements?|statute|must report|annual reporting)\b/.test(key)) return reporting;
  if (/\b(?:medicaid|medical assistance|managed care|health plan)\b/.test(key) &&
      /\b(?:taking new patients|accept(?:ing|s)? new patients|provider availability|appointment availability)\b/.test(key)) return providerAccess;
  return undefined;
}

/** Reuse an existing header row when its destination is already in the compact navigation. */
export function withStaffDestinations(rows: { title: string; href: string; key: string; exact: string[] }[]) {
  const byHref = new Map(rows.map(row => [row.href, row]));
  for (const { href, title, aliases } of staffDestinations) {
    const row = byHref.get(href);
    const extra = aliases.filter(key => key !== searchKey(row?.title ?? title));
    const exact = [...new Set([...(row?.exact ?? []), ...aliases])];
    byHref.set(href, { href, title: row?.title ?? title, exact, key: [row?.key, ...extra].filter(Boolean).join(" ") });
  }
  // If a help page and program share a name, the exact program precedes its related help page.
  const menu = [...byHref.values()];
  for (const row of rows) {
    const primary = names.get(searchKey(row.title));
    if (!primary || primary.href === row.href) continue;
    const current = menu.findIndex(r => r.href === primary.href);
    const before = menu.findIndex(r => r.href === row.href);
    if (current > before) menu.splice(before, 0, menu.splice(current, 1)[0]);
  }
  return menu;
}
