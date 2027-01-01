// DHS Employment First, County view. These are the displayed statewide aggregates,
// not an export of restricted or suppressed rows. Never apply Tableau filters to them.
export const employmentId = "employment-first-data-dashboards";
export const statewide = [
  { fy: 2022, total: 73833, none: 48332, below600: 12522, atLeast600: 12979, working: 25501, competitive: 15117, provider: 10384, competitiveMean: 1066, providerMean: 527 },
  { fy: 2023, total: 76623, none: 50699, below600: 11650, atLeast600: 14274, working: 25924, competitive: 15928, provider: 9996, competitiveMean: 1182, providerMean: 608 },
  { fy: 2024, total: 81852, none: 53827, below600: 11693, atLeast600: 16332, working: 28025, competitive: 17954, provider: 10071, competitiveMean: 1261, providerMean: 667 },
] as const;

export const number = (n: number) => n.toLocaleString("en-US");
export const employmentFacts = [
  "Employment First statewide, all listed programs and ages 16–64 with a paid claim. These figures do not reflect local filters.",
  ...statewide.map(r => `FY ${r.fy} of ${number(r.total)} people, ${number(r.working)} had earnings, ${number(r.none)} had none, ${number(r.below600)} averaged $1–$599 and ${number(r.atLeast600)} averaged at least $600 per month worked. Competitive employers accounted for ${number(r.competitive)} workers averaging $${number(r.competitiveMean)} per month and providers for ${number(r.provider)} averaging $${number(r.providerMean)}.`),
  "DHS reports 34.2% with earnings for FY 2024. The 8.1% increase is a change in the count of earners since FY 2023.",
  "Separate 14(c) county and provider reports cover subminimum wages for August 1, 2023 through June 30, 2024. The two reports each give the same statewide total of 3,570 people. Count it once. An earnings band cannot establish an hourly wage. The in-app tables allow selection of county, Tribal agency or service provider, program and age. Use the selected group’s figures for local questions. Never estimate withheld cells."
].join(" ");

export const employmentTableau = "https://public.tableau.com/views/EmploymentDashboards/CountyFilter?:embed=y&:showVizHome=no&:host_url=https%3A%2F%2Fpublic.tableau.com%2F&:embed_code_version=3&:tabs=yes&:toolbar=yes&:animate_transition=yes&:display_static_image=no&:display_spinner=no&:display_overlay=yes&:display_count=yes&publish=yes&:loadOrderID=0";
