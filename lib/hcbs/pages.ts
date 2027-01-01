/**
 * Home and community-based services (HCBS): the front door and its two companion pages.
 *
 * Owner direction, December 21, 2026: the division's HCBS unit is one of the two anchor units of the program, and the
 * application must be especially well grounded in waivers, Waiver Reimagine, person-centered planning and informed
 * choice. These pages gather what is already here by task, and add two short pages for decisions HCBS colleagues
 * make. The application is voluntary: the questions are prompts teams can choose to use, never a checklist.
 *
 * Plain data, no server imports: the pages, Ask (lib/hcbs/evidence.ts) and the tests all read this one module.
 * Text uses [label](href) for links and **bold**; components/hcbs-text.tsx renders it.
 */

export type HcbsLink = { label: string; href: string; note?: string };
export type HcbsTask = { id: string; title: string; intro: string; links: HcbsLink[] };
export type HcbsSource = { title: string; url?: string; library?: string };

export const HCBS_PATH = "/hcbs";
export const POLICY_TOOLS = "/one-dsd/workplace/project-practice/policy-tools";
export const tool = (id: "options" | "continuity" | "burden" | "funnel" | "readiness" | "accountability") => `${POLICY_TOOLS}?tool=${id}`;

/** Each page as Ask and search know it. The slug opens the page (app/r/[slug] sends it on). */
export const HCBS_PAGES = [
  { slug: "hcbs-front-door", path: "/hcbs", title: "Home and community-based services",
    summary: "Learning, guidance and tools for waivers, Waiver Reimagine, person-centered planning and informed choice, gathered by the task in front of you." },
  { slug: "hcbs-waiver-reimagine", path: "/hcbs/waiver-reimagine", title: "Waiver Reimagine: what is changing, and what to watch for",
    summary: "What the new Disability Waiver Program is meant to change, where the work stands, and questions to keep in view for fairness, choice and continuity." },
  { slug: "hcbs-equity-questions", path: "/hcbs/equity-questions", title: "Equity questions for a waiver or HCBS policy change",
    summary: "Helpful prompts for looking at a waiver, rate, limit, allocation, provider or notice change while alternatives are still open, and a guide to the depth of equity analysis that fits." },
] as const;
export type HcbsPageSlug = (typeof HCBS_PAGES)[number]["slug"];

/** Where an HCBS page slug opens, or undefined for any other slug. */
export function hcbsPageHref(slug: string): string | undefined {
  return HCBS_PAGES.find(page => page.slug === slug)?.path;
}

// ---------------------------------------------------------------------------------------------------------------
// The front door
// ---------------------------------------------------------------------------------------------------------------

export const FRONT_DOOR = {
  lead: "Learning, guidance and tools for waiver, planning and HCBS policy work. Start with the task in front of you.",
  more: [
    "This page gathers what the application already offers for home and community-based services: disability waivers, Waiver Reimagine, person-centered planning and informed choice, and the policy and practice around them.",
    "The Community-Based Services Manual and the federally approved waiver plans govern this work. The summaries here help you find and understand the right source; they do not replace it.",
  ],
  tasks: [
    { id: "planning", title: "Planning with a person", intro: "Support plans start with the life the person wants and the choices they make, including choices that carry risk.", links: [
      { label: "Person-Centered, Informed Choice and Transition Protocol", href: "/r/person-centered-informed-choice-and-transition-protocol-policy-summary" },
      { label: "The protocol as a job aid", href: "/r/manual-companion-protocol" },
      { label: "Encouraging informed choice and discussing risk", href: "/r/manual-companion-risk" },
      { label: "Facilitating person-centered planning", href: "/r/manual-companion-pcpf" },
      { label: "Keep the person's choices at the center", href: "/practice/disability/person-centered", note: "practice scenario" },
      { label: "Culturally responsive person-centered planning", href: "/r/dc-s29-culturally-responsive-person-centered-planning", note: "course" },
      { label: "Culturally responsive person-centered planning in depth", href: "/r/dc-i59-culturally-responsive-person-centered-planning-i", note: "course" },
      { label: "Supported decision-making basics", href: "/r/dc-s28-supported-decision-making-basics", note: "course" },
    ] },
    { id: "assessment", title: "Assessment and the support plan", intro: "What MnCHOICES covers, what the support plan includes, and the timelines that apply.", links: [
      { label: "MnCHOICES", href: "/r/community-based-services-manual-mnchoices-policy-summary" },
      { label: "The MnCHOICES assessment process", href: "/r/community-based-services-manual-mnchoices-assessment-process-policy-summary" },
      { label: "Assessment applicability and timelines", href: "/r/community-based-services-manual-assessment-applicability-and-timelines-policy-su" },
      { label: "Support planning for long-term services and supports", href: "/r/manual-companion-sp", note: "job aid" },
      { label: "Emergency backup planning", href: "/r/manual-companion-backup", note: "job aid" },
    ] },
    { id: "waivers", title: "The waivers and what they cover", intro: "Eligibility, services and federal authority for each disability waiver.", links: [
      { label: "Waiver and Alternative Care programs overview", href: "/r/community-based-services-manual-waiver-and-alternative-care-programs-overview-po" },
      { label: "Community Access for Disability Inclusion (CADI) Waiver", href: "/r/community-access-for-disability-inclusion-waiver-policy-summary" },
      { label: "Developmental Disabilities (DD) Waiver", href: "/r/developmental-disabilities-waiver-policy-summary" },
      { label: "DD waiver waiting list guide", href: "/r/developmental-disabilities-waiver-waiting-list-guide-policy-summary" },
      { label: "Brain Injury (BI) Waiver", href: "/r/community-based-services-manual-brain-injury-waiver-policy-summary" },
      { label: "Community Alternative Care (CAC) Waiver", href: "/r/community-alternative-care-waiver-policy-summary" },
      { label: "House Research overview of Minnesota's waiver programs", href: "/r/overview-of-medicaid-home-and-community-based-waiver-services-minnesota-house-re", note: "a clear introduction" },
    ] },
    { id: "waiver-reimagine", title: "Waiver Reimagine and the new Disability Waiver Program", intro: "Where the redesign stands, what it is meant to change, and the questions it raises for fairness and choice.", links: [
      { label: "Waiver Reimagine: what is changing, and what to watch for", href: "/hcbs/waiver-reimagine" },
      { label: "What 2026 legislative changes mean for the new program", href: "/r/waiver-reimagine-update-what-2026-legislative-changes-mean-for-the-new-disabilit" },
      { label: "October 2026 update", href: "/r/disability-waiver-program-october-2026-update-waiver-reimagine-policy-summary" },
      { label: "Leading a major redesign under uncertainty", href: "/r/dsd-leading-system-change", note: "leadership course" },
    ] },
    { id: "self-direction", title: "Self-direction and employment", intro: "Consumer Directed Community Supports (CDCS), paying family members, and supporting a person's employment goals.", links: [
      { label: "Consumer-directed community supports", href: "/r/consumer-directed-community-supports-policy-summary" },
      { label: "The CDCS policy manual", href: "/r/consumer-directed-community-supports-policy-manual-policy-summary" },
      { label: "Paying relatives and legally responsible individuals", href: "/r/paying-relatives-and-legally-responsible-individuals-policy-summary" },
      { label: "Employment First in the manual", href: "/r/community-based-services-manual-employment-overview-employment-first-policy-summ" },
      { label: "Support employment goals and informed choice", href: "/practice/disability/employment-first", note: "practice scenario" },
      { label: "Employment First for staff", href: "/r/dc-s25-employment-first-for-staff", note: "course" },
    ] },
    { id: "notices", title: "Notices, appeals and letters people receive", intro: "What a notice includes, how appeals work, and how to make a letter usable.", links: [
      { label: "Notice of action", href: "/r/manual-companion-noa", note: "job aid" },
      { label: "Appeals in the Community-Based Services Manual", href: "/r/community-based-services-manual-appeals-policy-summary" },
      { label: "Appeals and fair hearings, Minnesota Statutes 256.045", href: "/r/minnesota-statutes-256-045-administrative-and-judicial-review-of-human-services" },
      { label: "Rewrite it in plain language", href: "/practice/plain-language" },
      { label: "Language access checklist", href: "/r/language-access-checklist" },
    ] },
    { id: "providers", title: "Providers, settings and standards", intro: "Provider standards, the settings rule, positive supports and current licensing limits.", links: [
      { label: "Chapter 245D, Home and Community-Based Services Standards", href: "/r/minnesota-statutes-chapter-245d-home-and-community-based-services-standards-poli" },
      { label: "Temporary moratorium on 245D licenses, 2026 to 2027", href: "/r/temporary-moratorium-on-245d-home-and-community-based-services-licenses-january" },
      { label: "Home and community-based settings rule", href: "/r/home-and-community-based-settings-final-rule-cms-2249-f-and-cms-2296-f-79-fr-294" },
      { label: "Support community living and self-determination", href: "/practice/disability/community-living", note: "practice scenario" },
      { label: "Positive Supports and Reducing Restrictive Practices", href: "/r/dsd-positive-supports" },
    ] },
    { id: "lead-agencies", title: "Lead agencies and statewide guidance", intro: "How DHS, counties, Tribal Nations and managed care organizations share the work.", links: [
      { label: "State and lead agency oversight responsibilities", href: "/r/community-based-services-manual-state-and-lead-agency-oversight-responsibilities" },
      { label: "Lead Agency Reviews: frequently asked questions", href: "/r/home-and-community-based-services-lead-agency-review-frequently-asked-questions" },
      { label: "Tribal administration of HCBS programs", href: "/r/community-based-services-manual-tribal-administration-and-management-of-home-and" },
      { label: "Waiver, Alternative Care and Essential Community Supports case management", href: "/r/manual-companion-cm", note: "job aid" },
    ] },
    { id: "policy-change", title: "Changing a waiver policy, rate or service", intro: "While alternatives are still open, it helps to look at who a change supports, who it may burden, and what would make it work better.", links: [
      { label: "Equity questions for a waiver or HCBS policy change", href: "/hcbs/equity-questions" },
      { label: "HCBS policy and program tools", href: POLICY_TOOLS, note: "scope and options, continuity safeguards, administrative burden, service pathways, partner readiness, accountability" },
      { label: "DHS Equity Analysis Toolkit", href: "/learn/equity-toolkit/resources" },
      { label: "The Toolkit's drafting workspace", href: "/learn/equity-toolkit/practice" },
      { label: "Analyze a decision at the right depth", href: "/equity-review" },
      { label: "Equity in waiver and HCBS program design", href: "/r/dc-l22-equity-in-waiver-and-hcbs-program-design", note: "course" },
    ] },
    { id: "access", title: "Access and differences between groups", intro: "Read access data with care: compare the right groups, name what is missing, and pair the numbers with people's experience.", links: [
      { label: "Understanding disparities in HCBS access", href: "/r/dc-s94-understanding-disparities-in-hcbs-access", note: "course" },
      { label: "Use disability data without losing people's experience", href: "/practice/disability/data", note: "practice scenario" },
      { label: "Employment service access for people on disability waivers, age 14 to 21, fiscal year 2024", href: "/r/employment-service-access-for-people-on-disability-waivers-age-14-to-21-fiscal-y-3" },
      { label: "Compare approved aggregate outcomes", href: "/practice/analysis-toolkit?tool=equitydash" },
    ] },
    { id: "thinking-partner", title: "Talking an equity question through", intro: "Sometimes the most useful next step is a conversation. These are good places to find a colleague to think with. The decision stays with the person or unit responsible for it.", links: [
      { label: "Where to get help with equity questions", href: "/r/dc-s10-where-to-get-help-with-equity-questions", note: "course" },
      { label: "One DSD Team", href: "/one-dsd/team" },
      { label: "Amplify Equity", href: "/one-dsd/amplify" },
    ] },
  ] satisfies HcbsTask[],
  keepGoing: [
    "The [Practice Companion](/practice/manual-companion) holds plain-language guides to Community-Based Services Manual pages, a worksheet for reviewing a page you use, and a planner for a policy discussion.",
    "You can also [ask a question about your work](/ask). Ask answers from the application's library and shows the sources it used, so you can check a detail in the manual.",
  ],
  sources: [
    { title: "Minnesota Department of Human Services, Community-Based Services Manual", url: "https://www.dhs.state.mn.us/main/idcplg?IdcService=GET_DYNAMIC_CONVERSION&RevisionSelectionMethod=LatestReleased&dDocName=id_000402" },
    { title: "Minnesota Department of Human Services, Home and community-based service waivers", url: "https://mn.gov/dhs/disability-aging/home-and-community-services/programs-and-services/hcbs-waivers/" },
    { title: "Minnesota Department of Human Services, Person-centered practices", url: "https://mn.gov/dhs/partners-and-providers/program-overviews/long-term-services-and-supports/person-centered-practices/" },
    { title: "Minnesota Department of Human Services, Disability Waiver Program", url: "https://mn.gov/dhs/disability-waiver-program/" },
  ] satisfies HcbsSource[],
};

// ---------------------------------------------------------------------------------------------------------------
// Waiver Reimagine
// ---------------------------------------------------------------------------------------------------------------

export const WAIVER_REIMAGINE = {
  lead: "Minnesota is replacing its four disability waivers with a new Disability Waiver Program.",
  intro: "This page explains what is meant to change, where the work stands, and the questions it raises for fairness, choice and continuity. Use it to prepare for conversations with colleagues, lead agencies and the people who use services.",
  changes: {
    intro: "Today, a person's waiver depends largely on their disability: Brain Injury (BI), Community Alternative Care (CAC), Community Access for Disability Inclusion (CADI) or Developmental Disabilities (DD). Through Waiver Reimagine, DHS plans to:",
    items: [
      "**Move from four waivers to two, based on where a person lives** rather than on diagnosis. The 2021 report to the Legislature describes an Individual Support Waiver for people who live independently or with family, and a Residential Support Waiver for people in group or shared living, keeping current level-of-care and eligibility rules. [1]",
      "**Introduce individual budgets.** A person's MnCHOICES assessment would assign a support range, and the support range would set a budget range. [1] [2]",
      "**Offer a budget exception process** for people whose assessed needs a standard budget does not meet. [3] [4]",
      "**Expand self-direction**, and make Consumer Directed Community Supports (CDCS) easier to use alongside other services, as people asked. [4]",
    ],
    after: "The first phase is already in place: since January 2021, the four waivers have used a common, simplified service menu. [4] [5]",
  },
  status: {
    items: [
      "The new Disability Waiver Program **will not launch on January 1, 2027**, the date the Legislature had set. The division announced this on March 23, 2026, and no new date has been named. [6]",
      "Launch will be **rolling and phased**. It can begin only after the Centers for Medicare & Medicaid Services approves the new waiver plans, and after people have received an assigned support range and budget range through a MnCHOICES assessment **at least 12 months before launch**, for planning. [2]",
      "In October 2026, DHS paused work on Residential Support Waiver budget ranges and said Individual Support Waiver ranges may need to be updated again once a new implementation date is set. [3]",
      "DHS describes its 2026 focus as budget exceptions, self-direction policy, support planning and waiver budget management, as it prepares the waiver plans for public comment and submission to CMS. [4]",
      "The Legislature created an **Advisory Task Force on Waiver Reimagine** to evaluate the work and make recommendations; its report is due to the Legislature by January 15, 2027. [7]",
    ],
    after: "Until the new program launches, the current waivers and the Community-Based Services Manual remain in effect. For policy in effect now, DHS points readers to the manual's \"What's new\" page. [3]",
  },
  why: {
    intro: "DHS has said the redesign responds to what people told it over close to a decade of engagement: [4]",
    items: [
      "**Funding doesn't seem fair.** People with the same needs don't always get the same funding.",
      "**The system is too complex.** Different rules and services for each waiver are hard to navigate.",
      "**Choice and flexibility are limited.** Counties and Tribal Nations decide what services people get and how much; some people can pick their waiver and others cannot.",
      "**There is too much reliance on structured living settings.**",
    ],
    goal: "One of the program's stated goals is that it be fairer: \"Everyone follows the same clear path to services, regardless of disability, county or Tribal Nation.\" [4]",
    reflection: "A single, consistent path can reduce unfair differences. It can also carry new ones. A budget model is only as fair as the assessment behind it, and a clear rule still lands differently on people with different languages, supports, housing and trust in public systems. The questions below help keep both possibilities in view.",
  },
  questions: {
    intro: "These are prompts for planning, technical assistance and conversation. Use the ones that fit your work. They are questions, not findings about the program.",
    groups: [
      { title: "The assessment behind the budget", items: [
        "Does the MnCHOICES assessment capture need accurately for people who use an interpreter, who describe need in cultural terms, or whose families provide care they do not name as \"support\"?",
        "How would DHS and lead agencies notice if a support range understates need for a particular group?",
      ] },
      { title: "Moving to a new budget", items: [
        "Who may see their budget go down, and what keeps their support continuous while they plan?",
        "Will the 12-month planning notice reach people in a form they can use: plain language, their language, an accessible format, and a person to talk it through with?",
      ] },
      { title: "Exceptions", items: [
        "Who knows the exception process exists, and who has help to use it?",
        "Will the process work as well for people without an advocate, family member or experienced case manager?",
      ] },
      { title: "Self-direction", items: [
        "Who has the support, time and information to self-direct, and where are support planners and financial management services harder to reach?",
        "How will self-direction work for people in Greater Minnesota and in communities where culturally specific providers are scarce?",
      ] },
      { title: "Counties, Tribal Nations and providers", items: [
        "Are lead agencies and Tribal Nations ready, with training, systems and staff time, before people move to the new program?",
        "Has Tribal consultation, as a government-to-government process, taken place on the parts that affect Tribal Nations and their members?",
      ] },
      { title: "Learning after launch", items: [
        "Which results will be watched by race and ethnicity, language, disability, age and region: budgets, exceptions requested and granted, self-direction use, appeals, and moves to more or less integrated settings?",
        "How will people who use services hear what was learned and what changed?",
      ] },
    ],
  },
  next: [
    "**Policy and program staff:** try [Equity questions for a waiver or HCBS policy change](/hcbs/equity-questions) on the Waiver Reimagine decisions you touch, and the [Service Pathway & Disparity Funnel Builder](" + tool("funnel") + ") to plan what to measure.",
    "**Technical assistance and lead agency liaison staff:** the [Administrative Burden & Trust-Centered Navigation Check](" + tool("burden") + ") can help with the letters, forms and steps people will meet during the transition.",
    "**Staff who support people in planning:** keep the focus on informed choice. The [Person-Centered, Informed Choice and Transition Protocol](/r/manual-companion-protocol) still applies, and a budget range does not decide a person's goals.",
    "**Leaders:** see [Leading a major redesign under uncertainty](/r/dsd-leading-system-change).",
    "**Anyone:** talk a question through with colleagues on the [One DSD Team](/one-dsd/team). People who use services can share their views through DHS's [feedback form](https://mndhs.qualtrics.com/jfe/form/SV_4SMui2aFuGG7dlA) and the [Disability Hub MN Virtual Insight Panel](https://disabilityhubmn.org/get-involved/virtual-insight-panel-vip/join-the-vip/); county and Tribal Nation staff, providers and advocates can join the [Professional Insight Panel](https://mndhs.qualtrics.com/jfe/form/SV_204z3rEagMP7c1M).",
  ],
  sources: [
    { title: "Minnesota Department of Human Services, Waiver Reimagine: Phase 1 Service Streamline and Phase 2 Recommendations for Reshaping Waivers and Individualized Budgets (DHS-7841B, January 2021)", url: "https://edocs.dhs.state.mn.us/lfserver/Public/DHS-7841B-ENG", library: "waiver-reimagine-phase-1-service-streamline-and-phase-2-recommendations-for-resh" },
    { title: "Minnesota Department of Human Services, Waiver Reimagine update: what 2026 legislative changes mean for the new Disability Waiver Program (July 6, 2026)", library: "waiver-reimagine-update-what-2026-legislative-changes-mean-for-the-new-disabilit" },
    { title: "Minnesota Department of Human Services, Disability Waiver Program October 2026 updates", url: "https://mn.gov/dhs/disability-waiver-program/resources/oct-2026-updates.jsp", library: "disability-waiver-program-october-2026-update-waiver-reimagine-policy-summary" },
    { title: "Minnesota Department of Human Services, How We Got Here (Disability Waiver Program)", url: "https://mn.gov/dhs/disability-waiver-program/background/" },
    { title: "Crosswalk for Waiver Reimagine streamlined services", library: "crosswalk-for-waiver-reimagine-streamlined-services-policy-summary" },
    { title: "Disability Services Division bulletin, Waiver Reimagine update: delayed launch of Minnesota's new disability waiver program (March 23, 2026)", library: "waiver-reimagine-launch-of-the-new-disability-waiver-program-delayed-past-januar" },
    { title: "Minnesota Statutes, section 256B.4907, Advisory Task Force on Waiver Reimagine", library: "minnesota-statutes-section-256b-4907-advisory-task-force-on-waiver-reimagine-pol" },
  ] satisfies HcbsSource[],
};

// ---------------------------------------------------------------------------------------------------------------
// Equity questions for a waiver or HCBS policy change
// ---------------------------------------------------------------------------------------------------------------

export type ChangeKind = { id: string; change: string; start: string; also: HcbsLink[] };

export const EQUITY_QUESTIONS = {
  lead: "Helpful prompts for looking at a change while alternatives are still open.",
  intro: [
    "Waiver amendments, service limits, rate changes, allocation rules, provider standards and the letters people receive all shape who gets support and how easily. These questions can help a team look at a change early: who it supports, who it may burden, and what would make it work better. Use the ones that fit your work; there is no need to answer them all.",
    "The DHS Equity Policy asks us to consider how our decisions affect the people we serve, and the DHS Equity Analysis Toolkit is the department's way of doing that. This page helps you apply both to HCBS work and choose a depth that fits the decision. If you'd like a colleague to think it through with, the [One DSD Team](/one-dsd/team) is a good place to start.",
  ],
  kinds: [
    { id: "amendment", change: "A waiver amendment or renewal", start: "The Toolkit's full equity analysis", also: [{ label: "Policy Options, Scope & Tradeoff Companion", href: tool("options") }] },
    { id: "limit", change: "A new service limit, cap or eligibility condition", start: "The Toolkit's full equity analysis", also: [{ label: "Program Integrity & Continuity Safeguard Screen", href: tool("continuity") }] },
    { id: "rate", change: "A rate change or a change to rate exceptions", start: "The Toolkit's full equity analysis", also: [{ label: "Continuity Safeguard Screen", href: tool("continuity") }, { label: "Service Pathway & Disparity Funnel Builder", href: tool("funnel") }] },
    { id: "allocation", change: "An allocation, budget management or waiting-list rule", start: "The Toolkit's full equity analysis", also: [{ label: "Service Pathway & Disparity Funnel Builder", href: tool("funnel") }] },
    { id: "provider", change: "A provider standard, licensing or enrollment change", start: "The Toolkit's full equity analysis", also: [{ label: "Continuity Safeguard Screen", href: tool("continuity") }, { label: "Implementation Readiness Check", href: tool("readiness") }] },
    { id: "notice", change: "A notice, form or letter people receive", start: "A standard analysis, with language access in view", also: [{ label: "Administrative Burden & Trust-Centered Navigation Check", href: tool("burden") }, { label: "Language access checklist", href: "/r/language-access-checklist" }] },
    { id: "guidance", change: "Manual guidance, a bulletin or a training for lead agencies", start: "A quick look first; go deeper if it changes what people receive", also: [{ label: "Administrative Burden Check", href: tool("burden") }, { label: "Implementation Readiness Check", href: tool("readiness") }] },
    { id: "roles", change: "Who does what across DHS, counties, Tribal Nations, managed care and contracted partners", start: "The Toolkit's full equity analysis", also: [{ label: "Delivery Model, Accountability & Shared-Voice Mapper", href: tool("accountability") }] },
  ] satisfies ChangeKind[],
  depthNote: "A quick look is a good first step. For a decision with lasting effects on people's services, the Toolkit's fuller analysis usually fits better. [Analyze a decision at the right depth](/equity-review) explains the difference.",
  every: [
    { title: "The decision", items: [
      "What exactly is changing, and what problem is it meant to solve?",
      "What is set by federal rule, state law or the approved waiver plan, and what is a DHS choice? It helps to name the citation for each fixed part.",
      "Who decides, who approves, and by when? What can still change?",
    ] },
    { title: "The people affected", items: [
      "Who uses the services affected, by waiver, age, race and ethnicity, language, disability, region and living setting?",
      "Who is likely to feel the change most: people with the highest support needs, people who self-direct, people in Greater Minnesota, people who use an interpreter, people served by culturally specific providers, people living with family?",
      "What does the change ask of family caregivers, case managers, assessors and providers?",
    ] },
    { title: "The evidence", items: [
      "What do the data show, and what do they not show? Naming missing data plainly, such as language by waiver, keeps \"no data\" from being read as \"no problem.\"",
      "What have people who use services, families, lead agencies, Tribal Nations and providers already told DHS about this issue?",
    ] },
    { title: "Benefits, burdens and alternatives", items: [
      "Who benefits, and who may lose services, hours, a provider or a setting?",
      "Could anyone lose support during the switch? What keeps it continuous?",
      "What are two or three workable alternatives, including keeping current practice? How does each land on the groups above?",
    ] },
    { title: "Choice and the person's direction", items: [
      "Does the change keep person-centered planning and informed choice intact, as federal rules for person-centered service plans (42 CFR 441.301(c)) and the Person-Centered, Informed Choice and Transition Protocol describe?",
      "Could it push anyone toward a more restrictive setting, or away from competitive integrated employment?",
    ] },
    { title: "Telling people, and hearing back", items: [
      "How will people learn about the change, in plain language, in their language and in an accessible format?",
      "How will they know their appeal rights, and who can help them use them?",
      "How will the team find out whether the change worked as intended, and for whom? Who will look at that, and when?",
    ] },
  ],
  specific: [
    { title: "Waiver amendments and renewals", facts: [
      "Federal rules ask for a public input process for new 1915(c) waivers and for substantive changes through a renewal or amendment. It is completed at least 30 days before the change takes effect or goes to CMS, whichever comes first, and it includes consultation with federally recognized Tribes, Indian health programs and Urban Indian Organizations (42 CFR 441.304(f)).",
    ], items: [
      "Is the public comment period planned with enough time to change the draft in response to what people say?",
      "Will the public notice be accessible, and will it reach people who use the waiver, not only organizations?",
      "Is Tribal consultation planned as its own government-to-government process? Including Tribal staff in a workgroup is not consultation. For current steps, connect with the Office of Indian Affairs and the DHS offices that handle Tribal relations and consultation.",
    ] },
    { title: "Service limits and caps", facts: [], items: [
      "How many people now receive more than the new limit, and who are they?",
      "What exception, transition period or alternative service is available, and does it work as well for people without an advocate?",
      "Where are the alternatives scarce, for example transportation or respite in Greater Minnesota?",
    ] },
    { title: "Rates", facts: [
      "Federal rules call for public notice of any significant proposed change in the methods and standards for setting waiver payment rates (42 CFR 441.304(e)).",
    ], items: [
      "Could the rate change reduce the number of providers, especially small, culturally specific or rural providers?",
      "How would the team notice a loss of access before people lose services?",
    ] },
    { title: "Allocations, budgets and waiting lists", facts: [], items: [
      "Who is waiting, for how long, and does that differ by county, race, language or disability?",
      "Do prioritization rules depend on information some people are less likely to have recorded?",
    ] },
    { title: "Provider standards and licensing", facts: [], items: [
      "Which providers can meet the new standard, and which communities rely on those who cannot?",
      "What continuity plan protects people whose provider closes or loses its license?",
    ] },
    { title: "Notices, forms and letters", facts: [
      "Federal rules set what a notice of action includes: the action, the reasons, the legal basis, the person's right to a hearing, and when services continue if a hearing is requested (42 CFR 431.210). It generally goes out at least 10 days before the action (42 CFR 431.211).",
    ], items: [
      "Can a person tell from the first paragraph what is changing, when, why, and what they can do?",
      "Has the letter been tried out with people who will receive it, and is it available in the languages DHS translates vital documents into?",
      "[Rewrite it in plain language](/practice/plain-language) and the [notice of action job aid](/r/manual-companion-noa) can help.",
    ] },
  ],
  record: {
    intro: "If it helps, keep a short note you can share with the person who owns the decision. Your notes stay in this open page until you download them. Leave out names, PMI numbers and any case, health or personnel details.",
    fields: [
      { id: "decision", label: "The decision, its fixed and open parts, and who decides" },
      { id: "people", label: "The groups most affected, and the evidence used, including what is missing" },
      { id: "voices", label: "What people affected said, who was not reached, and how they will hear what changed" },
      { id: "alternatives", label: "The alternatives considered, and why one was chosen" },
      { id: "follow", label: "What will be watched after the change, by whom, and when it will be reviewed" },
    ],
    caution: "A completed note is a starting point for sound judgment. It does not show that a change is equitable, and it does not take the place of hearing from the people affected.",
  },
  keepGoing: [
    { label: "DHS Equity Analysis Toolkit", href: "/learn/equity-toolkit/resources" },
    { label: "The Toolkit's drafting workspace", href: "/learn/equity-toolkit/practice" },
    { label: "HCBS policy and program tools", href: POLICY_TOOLS },
    { label: "Equity in waiver and HCBS program design", href: "/r/dc-l22-equity-in-waiver-and-hcbs-program-design", note: "course" },
    { label: "Understanding disparities in HCBS access", href: "/r/dc-s94-understanding-disparities-in-hcbs-access", note: "course" },
    { label: "Engage people with disabilities before decisions are fixed", href: "/practice/disability/outreach", note: "practice scenario" },
    { label: "National CLAS Standards planning", href: "/practice/clas" },
    { label: "Home and community-based services", href: "/hcbs" },
  ] satisfies HcbsLink[],
  sources: [
    { title: "Minnesota Department of Human Services, Equity Policy", url: "https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf" },
    { title: "State of Minnesota, Equity Analysis Toolkit (Office of Equity, Opportunity and Access)", url: "https://mn.gov/oeoa/resources/equity-analysis-toolkit/" },
    { title: "42 CFR 441.304, duration, extension and amendment of a waiver (paragraphs (e) and (f))", url: "https://www.ecfr.gov/current/title-42/section-441.304" },
    { title: "42 CFR 441.301(c), person-centered service plans and home and community-based settings", library: "42-cfr-441-301-c-person-centered-service-plans-and-home-and-community-based-sett" },
    { title: "42 CFR 431.210 and 431.211, content and timing of notice", url: "https://www.ecfr.gov/current/title-42/part-431/subpart-E" },
    { title: "Community-Based Services Manual: Notice of action", library: "community-based-services-manual-notice-of-action-policy-summary" },
    { title: "Community-Based Services Manual: Appeals", library: "community-based-services-manual-appeals-policy-summary" },
    { title: "Minnesota Statutes, section 10.65, government-to-government relationship with Tribal governments", url: "https://www.revisor.mn.gov/statutes/cite/10.65" },
    { title: "U.S. Department of Health and Human Services, Office of Minority Health, National CLAS Standards", url: "https://thinkculturalhealth.hhs.gov/clas" },
  ] satisfies HcbsSource[],
};

/** Page text without its markup, for Ask. Links keep their address in brackets. */
export function plainHcbsText(text: string): string {
  return text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)").replace(/\*\*([^*]+)\*\*/g, "$1");
}

/** Every internal address the three pages link to, for the link check in the tests. */
export function hcbsInternalLinks(): string[] {
  const inText = (text: string) => [...text.matchAll(/\]\((\/[^)]+)\)/g)].map(match => match[1]);
  const all = [
    ...FRONT_DOOR.tasks.flatMap(task => task.links.map(link => link.href)), ...FRONT_DOOR.keepGoing.flatMap(inText),
    ...WAIVER_REIMAGINE.next.flatMap(inText),
    ...EQUITY_QUESTIONS.intro.flatMap(inText), ...inText(EQUITY_QUESTIONS.depthNote), ...EQUITY_QUESTIONS.kinds.flatMap(kind => kind.also.map(link => link.href)),
    ...EQUITY_QUESTIONS.specific.flatMap(part => part.items.flatMap(inText)), ...EQUITY_QUESTIONS.keepGoing.map(link => link.href),
    ...[...WAIVER_REIMAGINE.sources, ...EQUITY_QUESTIONS.sources].flatMap(source => "library" in source && source.library ? [`/r/${source.library}`] : []),
  ];
  return [...new Set(all)].sort();
}

/** Every outside address the pages link to. */
export function hcbsExternalLinks(): string[] {
  const inText = (text: string) => [...text.matchAll(/\]\((https?:[^)]+)\)/g)].map(match => match[1]);
  return [...new Set([
    ...WAIVER_REIMAGINE.next.flatMap(inText),
    ...[...FRONT_DOOR.sources, ...WAIVER_REIMAGINE.sources, ...EQUITY_QUESTIONS.sources].flatMap(source => "url" in source && source.url ? [source.url] : []),
  ])].sort();
}
