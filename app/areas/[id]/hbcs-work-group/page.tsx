import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata = { title: "HBCS Work Group" };

/**
 * The HBCS Work Group (owner, 2026-11-29): a shared space for the Disability Services Division's Home and
 * Community-Based Services (HCBS) Services and Standards unit. It is another door into the application: each task
 * the unit carries routes to the existing resources most likely to help, so staff do not have to search for them.
 * Links only; the application stays the source. The unit's manager leads; the Equity and Inclusion Operations
 * Consultant supports the group as it needs. No staff names on the page.
 */
type Resource = { label: string; href: string };
type Task = { id: string; title: string; when: string; resources: Resource[]; ask: string };

const TOOLS = "/one-dsd/workplace/project-practice/policy-tools";

const TASKS: Task[] = [
  {
    id: "service-limits",
    title: "Carry out the 2027 service limits and waiver amendments",
    when: "A new legislative mandate or waiver rule needs a workable way to carry it out, with exceptions that keep people safe.",
    resources: [
      { label: "Policy options and tradeoffs (HCBS analysis tools)", href: TOOLS },
      { label: "Waiver service limits starting in 2027", href: "/community-outreach/policies/waiver-service-limits-2027" },
      { label: "Early intensive intervention: oversight and 2027 limits", href: "/community-outreach/policies/early-intensive-intervention-oversight-2025-2027" },
      { label: "Laws 2026, chapter 121: Human Services Policy and Finance Act", href: "/r/laws-of-minnesota-2026-chapter-121-s-f-4476-human-services-policy-and-finance-ac" },
      { label: "Equity in waiver and HCBS program design", href: "/courses/dc-l22-equity-in-waiver-and-hcbs-program-design" },
      { label: "Equity in transitions and implementation timelines", href: "/courses/dc-l29-equity-in-transitions-and-implementation-timelin" },
      { label: "Home and community-based services equity review", href: "/equity-review/hcbs" },
    ],
    ask: "What changes for waiver services on January 1, 2027, and how do exceptions work?",
  },
  {
    id: "case-management",
    title: "Support a case management working group",
    when: "The group compares county, Tribal, managed care and contracted models and needs a fair, documented process.",
    resources: [
      { label: "Plan a legislatively required working group", href: "/equity-review/working-group-plan" },
      { label: "Case management working group and rate evaluation", href: "/community-outreach/policies/waiver-case-management-working-group-2026" },
      { label: "Delivery model, accountability and shared-voice mapper (HCBS analysis tools)", href: TOOLS },
      { label: "Waiver case management", href: "/r/waiver-alternative-care-and-essential-community-supports-case-management-policy" },
      { label: "Requirements crosswalk", href: "/practice/requirements" },
    ],
    ask: "What does the case management working group in the 2026 law have to examine, and when is its report due?",
  },
  {
    id: "rates",
    title: "Weigh rates and rate exceptions",
    when: "A rate change, component value or exception decision affects who can get services and who can provide them.",
    resources: [
      { label: "Disability Waiver Rate System", href: "/r/disability-waiver-rate-system-minnesota-statutes-256b-4914-policy-summary" },
      { label: "Rate exception requests", href: "/r/disability-waiver-rate-system-exception-requests-policy-summary" },
      { label: "2026 rate remediation and component values", href: "/r/2026-disability-waiver-rate-system-component-values-tiered-rates-and-rate-remedi" },
      { label: "Equity in rate setting and budget decisions", href: "/courses/dc-l23-equity-in-rate-setting-and-budget-decisions" },
    ],
    ask: "What limits apply to residential rate exceptions, and what documentation does a renewal need?",
  },
  {
    id: "continuity",
    title: "Protect continuity during integrity actions",
    when: "A moratorium, revalidation, payment withhold or service cap could interrupt someone's support.",
    resources: [
      { label: "Program integrity and continuity safeguard screen (HCBS analysis tools)", href: TOOLS },
      { label: "High-risk provider revalidation and the federal enrollment freeze", href: "/community-outreach/policies/provider-revalidation-and-enrollment-freeze-2026" },
      { label: "Protecting the program without becoming the harm", href: "/courses/pi-protecting-program-without-harm" },
      { label: "What fraud enforcement actually costs", href: "/courses/pi-what-fraud-enforcement-costs" },
      { label: "245D licensing moratorium, 2026 to 2027", href: "/r/temporary-moratorium-on-245d-home-and-community-based-services-licenses-january" },
      { label: "Immigration status and fear of systems", href: "/courses/dc-s40-immigration-status-and-fear-of-systems" },
    ],
    ask: "How can a service stay uninterrupted when a provider is disenrolled for paperwork reasons?",
  },
  {
    id: "notices",
    title: "Write notices, forms and guidance people can use",
    when: "A notice, form, bulletin or manual update has to be understood by people of every language and ability.",
    resources: [
      { label: "Rewrite it in plain language", href: "/practice/plain-language" },
      { label: "Plan for culturally and linguistically appropriate services", href: "/practice/clas" },
      { label: "Notice of action", href: "/r/community-based-services-manual-notice-of-action-policy-summary" },
      { label: "Interpreters and translation for people with limited English", href: "/r/community-based-services-manual-limited-english-proficiency-program-interpreter" },
      { label: "Plain language for policy and bulletins", href: "/courses/dc-s56-plain-language-for-policy-and-bulletins" },
    ],
    ask: "How do I write a waiver notice so a family can understand what changed and what they can do?",
  },
  {
    id: "transitions",
    title: "Guide the move from personal care assistance to CFSS",
    when: "People and agencies are changing to Community First Services and Supports and need clear, timely help.",
    resources: [
      { label: "CFSS replaces PCA and CSG", href: "/r/community-first-services-and-supports-replaces-personal-care-assistance-and-the" },
      { label: "Collective bargaining for individual providers of self-directed services", href: "/community-outreach/policies/self-directed-workforce-bargaining-agreement" },
      { label: "CFSS policy manual", href: "/r/community-first-services-and-supports-policy-manual-policy-summary" },
      { label: "Administrative burden and trust check (HCBS analysis tools)", href: TOOLS },
      { label: "Self-direction and independent living", href: "/courses/dsd-03-self-direction-independent-living" },
    ],
    ask: "Which families are most affected by the move from PCA to CFSS, and how can the transition reach them?",
  },
  {
    id: "assessment",
    title: "Strengthen assessment and support planning",
    when: "MnCHOICES assessments, support plans and informed choice need to work for every person.",
    resources: [
      { label: "MnCHOICES", href: "/r/community-based-services-manual-mnchoices-policy-summary" },
      { label: "Charting the LifeCourse", href: "/community-outreach/policies/charting-the-lifecourse" },
      { label: "Public guardianship and supported decision-making", href: "/community-outreach/policies/public-guardianship-252a" },
      { label: "MnCHOICES interpreter guide", href: "/r/working-with-interpreters-in-mnchoices-assessments-certified-assessor-resource-f" },
      { label: "Person-centered, informed choice and transition protocol", href: "/r/person-centered-informed-choice-and-transition-protocol-policy-summary" },
      { label: "Culturally responsive person-centered planning", href: "/courses/dc-s29-culturally-responsive-person-centered-planning" },
    ],
    ask: "What makes informed choice real during a MnCHOICES assessment?",
  },
  {
    id: "employment",
    title: "Widen employment and community life",
    when: "People on waivers reach early job services but fewer reach ongoing support and real income.",
    resources: [
      { label: "Employment First: leading for competitive integrated employment", href: "/courses/dc-l17-employment-first-leading-for-competitive-integra" },
      { label: "Disability Hub MN and Disability Benefits 101", href: "/community-outreach/policies/disability-hub-mn" },
      { label: "Customized and competitive integrated employment", href: "/courses/dsd-05-customized-employment" },
      { label: "Positive supports and reducing restrictive practices", href: "/courses/dc-l18-positive-supports-and-reducing-restrictive-pract" },
      { label: "Minnesota Employment First policy", href: "/r/minnesota-employment-first-policy-policy-summary" },
    ],
    ask: "Where do people on waivers drop off on the way to paid work?",
  },
  {
    id: "data",
    title: "Read equity data honestly",
    when: "Enrollment looks steady, but some groups are not reaching the services or outcomes that follow.",
    resources: [
      { label: "Service pathway and disparity funnel (HCBS analysis tools)", href: TOOLS },
      { label: "Employment service access, ages 14 to 21", href: "/r/employment-service-access-for-people-on-disability-waivers-age-14-to-21-fiscal-y-3" },
      { label: "Understanding disparities in HCBS access", href: "/courses/dc-s94-understanding-disparities-in-hcbs-access" },
      { label: "County map of services and people served", href: "/community-outreach/county-map" },
    ],
    ask: "What does a risk ratio tell me about access, and what does it leave out?",
  },
  {
    id: "partners",
    title: "Work with counties, Tribal Nations and providers",
    when: "Guidance or a launch has to work across 87 counties, 11 Tribal Nations and many providers.",
    resources: [
      { label: "Partner readiness check (HCBS analysis tools)", href: TOOLS },
      { label: "County agencies", href: "/community-outreach/county-agencies" },
      { label: "Tribal administration of home and community-based services", href: "/r/community-based-services-manual-tribal-administration-and-management-of-home-and" },
      { label: "Tribal-specific guidance and the person or area responsible", href: "/learn/tribal-referral" },
      { label: "Partnering with counties and lead agencies", href: "/courses/dc-t83-partnering-with-counties-and-lead-agencies" },
    ],
    ask: "How do I check whether counties and Tribal Nations are ready before guidance goes out?",
  },
  {
    id: "burden",
    title: "Lighten the paperwork people carry",
    when: "People keep missing a deadline, misreading a notice or getting stuck in a process.",
    resources: [
      { label: "Administrative burden and trust check (HCBS analysis tools)", href: TOOLS },
      { label: "Administrative Burden: Policymaking by Other Means", href: "/r/administrative-burden-policymaking-by-other-means" },
      { label: "Trace a barrier through the whole service journey", href: "/learn/leadership/development/trace-a-service-barrier" },
      { label: "Structural equity analysis", href: "/equity-review/structural" },
    ],
    ask: "Which learning, paperwork and stress costs does this process put on families, and which can DHS take on instead?",
  },
  {
    id: "team",
    title: "Build the team and the ADSA goals together",
    when: "The unit wants to put three of the ADSA equity goals into practice and keep a team where people can speak up.",
    resources: [
      { label: "ADSA equity goals and the three-goal work plan", href: "/learn/equity-toolkit/goals#equity-work-plan" },
      { label: "Coordinating policy changes across units", href: "/courses/dc-t77-coordinating-policy-changes-across-units" },
      { label: "Building psychological safety on teams", href: "/courses/dc-l74-building-psychological-safety-on-teams" },
      { label: "Leadership", href: "/learn/leadership" },
    ],
    ask: "How do we choose three of the ADSA equity goals and turn them into a plan for our unit?",
  },
];

export default async function HbcsWorkGroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id !== "dsd") notFound();
  return <div className="shell reading article-layout hbcs-work-group">
    <p className="crumbs"><Link href="/areas">Across DHS</Link> › <Link href="/areas/adsa">Aging and Disability Services Administration</Link> › <Link href="/areas/dsd">Disability Services Division</Link></p>
    <h1>HBCS Work Group</h1>
    <p>A shared space for the Home and Community-Based Services (HCBS) Services and Standards unit to look closely at policies, procedures and service decisions, and to find fairer, clearer ways of working for the people the unit serves.</p>

    <h2>Who leads and who supports</h2>
    <ul>
      <li><strong>The HBCS manager leads the work group.</strong> The manager sets direction, chooses what the group takes on and keeps the work tied to the unit&apos;s priorities.</li>
      <li><strong>HBCS staff shape the work.</strong> You bring knowledge of the programs, the people served and how the work actually gets done. The questions you raise become the group&apos;s agenda.</li>
      <li><strong>The Equity and Inclusion Operations Consultant supports the group.</strong> Research, analysis, legislative background, learning resources and guidance, as the group needs them. Responsibility for decisions stays with the people who hold it.</li>
    </ul>

    <h2>Start from the work in front of you</h2>
    <p>Choose the task closest to what you are doing. Each one leads straight to the tools, rules and learning most likely to help, and a question you can take to <Link href="/ask">Ask</Link>.</p>
    <nav aria-label="Tasks" className="hbcs-task-index">
      <ul>{TASKS.map(t => <li key={t.id}><a href={`#${t.id}`}>{t.title}</a></li>)}</ul>
    </nav>
    {TASKS.map(t => <section key={t.id} id={t.id} className="card hbcs-task" aria-labelledby={`${t.id}-title`}>
      <h3 id={`${t.id}-title`}>{t.title}</h3>
      <p>{t.when}</p>
      <ul>{t.resources.map(r => <li key={r.href + r.label}><a href={r.href}>{r.label}</a></li>)}</ul>
      <p><Link href={`/ask?q=${encodeURIComponent(t.ask)}`}>Ask: {t.ask}</Link></p>
    </section>)}

    <h2>How to take part</h2>
    <ul>
      <li><strong>Bring a question</strong> to the manager or to a group session.</li>
      <li><strong>Work through something on your own</strong> with the tasks above, at your own pace.</li>
      <li><strong>Work it through with colleagues</strong> in a group session or a practice activity together.</li>
      <li><strong>Get deeper support</strong> from the consultant: research, analysis or guidance.</li>
    </ul>

    <h2>A first session to try</h2>
    <p>A team invites people to a video meeting about employment supports and attaches a scanned document. One person uses a screen reader. Another needs more time to communicate. No one has asked about access. <a href="/start#try-it">Read the example</a>.</p>
    <ul>
      <li><strong>Learn, 10 minutes.</strong> Read or listen to the scene. Name what the team assumed and what it needed to ask.</li>
      <li><strong>Practice, 10 minutes.</strong> Rewrite the invitation: an accessible format, another way to contribute, and how input will be used. Swap with a colleague and name one way to check whether the change helped.</li>
    </ul>

    <h2>Help the resources fit HBCS</h2>
    <p>HBCS is the first unit to use these resources, so your experience shapes them for everyone who follows. Say whether a tool or course helped with a real task. If a description of your role says you approve something you can only recommend, flag it; the fix is made once and carries through everywhere it appears. Name any resource you looked for and could not find. Bring it to the manager, a group session or the consultant.</p>
  </div>;
}
