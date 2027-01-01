// The automated response and the browser observation describe different checks.
// Never infer a publisher's sign-in policy from a browser permission failure.
const observed: Record<string, string> = {
  "medicaid-and-minnesotacare-population-health": "Population health topics and Medicaid and MinnesotaCare resources opened.",
  "disability-waiver-rate-cost-reporting": "The Disability Waiver Rate System cost reporting overview opened. Submitting a cost report is a separate step.",
  "employment-first-dashboard-guide": "The guidebook opened, including the definitions on the Data points tab.",
  "employment-first-data-dashboards": "The interactive Tableau view loaded with county, program and age filters. All four DHS spreadsheets were readable.",
  "hcbs-lead-agency-review-findings": "The HCBS lead agency review page opened.",
  "ltss-demographic-dashboard": "The Tableau introduction and navigation to LTSS demographic views loaded.",
  "ltss-performance-dashboard-by-lead-agency": "The interactive LTSS performance view loaded with questions covering 2020–2024.",
  "ltss-program-performance-measures": "The program performance overview opened with links to the measures.",
  "vulnerable-adult-protection-dashboard": "The page lists 2022–2025 PDF reports for statewide, county and demographic views.",
  "deed-uniform-report-card": "The enrollment chart and report tabs loaded, including wage change, retention and demographics.",
  "quarterly-employment-demographics-research": "The research page opened with articles on wage gaps and other workforce topics.",
  "governor-s-equity-office-contact-and-verification": "The Office of Equity, Opportunity, and Belonging contact page opened.",
  "children-s-cabinet": "The link led to the Children’s Cabinet page at Minnesota Management and Budget.",
  "equitable-procurement-goals": "Both spending charts opened, including the breakdown by certification source.",
  "inclusion-and-two-year-retention": "The retention trend and group comparison charts both loaded.",
  "office-of-inclusion-and-the-state-equity-analysis-tool": "The Office of Inclusion overview opened.",
  "one-minnesota-measurable-goals": "The One Minnesota Plan goals directory opened.",
  "state-reports-and-data-portal": "The reports and data directory opened.",
  "suspension-and-expulsion-initiative": "The Suspensions and Expulsions Report page opened with the initiative background.",
  "minnesota-storycollective": "The StoryCollective landing page opened. No story was submitted.",
  "olmstead-plan-goal-progress": "The Olmstead Plan progress overview opened.",
  "aging-and-older-adult-populations": "The State Demographic Center’s aging resources opened.",
  "immigration-and-language-in-minnesota": "The immigration and language topic page opened.",
  "minnesota-population-estimates-race-and-ethnicity": "The Data by Topic directory opened, including population, age, race and ethnicity.",
  "state-agencies-boards-and-commissions": "The state agency directory and agency descriptions opened."
};
const blocked = new Set(["direct-support-workforce-survey-2025","food-retail-access-and-improvement-grants","family-assistance-research-and-evaluation"]);
export function browserReview(id:string){
  if(blocked.has(id))return {opened:false,label:"Access unverified",detail:"Browser permissions stopped the visit before the site responded. Whether the publisher requires sign-in is unknown."};
  if(Object.hasOwn(observed,id))return {opened:true,label:"Opened without sign-in",detail:observed[id]};
  return null;
}
