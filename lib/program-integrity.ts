/**
 * Program integrity for county and Tribal human services staff, refactored from the Minnesota DHS
 * MinnesotaPartnerLink "Program Integrity" page into this application's style. Contacts, dates and
 * links were compared with the official DHS and DCYF pages; where an official address had moved,
 * the current address is used. Keep official names, contacts and dates exactly as the agencies
 * publish them, and point people to the agency page for anything they act on.
 */

export type Link = { label: string; href: string };
export type Contact = { label: string; value: string; href?: string };
export type Channel = { title: string; intro: string; contacts: Contact[]; links: Link[] };
export type Faq = { id: string; title: string; body: string[]; links: Link[] };
export type Question = { topic: string; email: string; note?: string };

export const PARTNERLINK_URL =
  "https://www.dhs.state.mn.us/main/idcplg/Enrollment_home_page.doc?IdcService=GET_DYNAMIC_CONVERSION&RevisionSelectionMethod=LatestReleased&dDocName=Program-Integrity";

export const INTRO = {
  title: "Program integrity",
  lead: "County and Tribal workers are trusted partners to the people they serve and to the state agencies. Here is how to report a concern about public funds and where to find current rules.",
  context:
    "Counties have the most direct access to people who need and receive services from state-administered programs. County workers serve as trusted partners with both program recipients and the Minnesota Department of Human Services (DHS) and the Department of Children, Youth, and Families (DCYF).",
};

export const REPORT = {
  title: "Report fraud, waste or abuse of public funds",
  body: [
    "When a program recipient shares information with a county or Tribal human services worker that could point to fraud, waste or abuse of public funds, please report it right away.",
    "Use the fraud reporting tip form to report suspected fraud at either agency. DHS reviews every report it receives, though not every report leads to an investigation.",
  ],
};

const DHS_REPORT = "https://mn.gov/dhs/about-us/about-human-services/terms-rights-access/report-fraud/";
const DCYF_REPORT = "https://dcyf.mn.gov/individuals-and-families/report-fraud";

export const CHANNELS: Channel[] = [
  {
    title: "Report fraud to the Department of Human Services",
    intro: "For programs DHS administers, including Minnesota Health Care Programs. Reports go to the DHS Office of Inspector General.",
    contacts: [
      { label: "Email", value: "OIG.Investigations.DHS@state.mn.us", href: "mailto:OIG.Investigations.DHS@state.mn.us" },
      { label: "Phone", value: "651-431-2650", href: "tel:+16514312650" },
      { label: "Toll-free", value: "800-657-3750", href: "tel:+18006573750" },
    ],
    links: [
      { label: "Use the DHS fraud reporting tool", href: DHS_REPORT },
      { label: "Report fraud in grants, contracts or other abuse of public resources (Hotline form on PartnerLink)", href: PARTNERLINK_URL },
    ],
  },
  {
    title: "Report fraud to the Department of Children, Youth, and Families",
    intro: "For programs DCYF administers. Call the Fraud Reporting Hotline, email, or use the tip form.",
    contacts: [
      { label: "Email", value: "report.dcyf@state.mn.us", href: "mailto:report.dcyf@state.mn.us" },
      { label: "Fraud Reporting Hotline", value: "651-539-8211", href: "tel:+16515398211" },
      { label: "Toll-free", value: "833-454-0155", href: "tel:+18334540155" },
    ],
    links: [{ label: "Use the DCYF Fraud Reporting Tip Form", href: DCYF_REPORT }],
  },
];

const LICENSING = "https://mn.gov/dhs/partners-and-providers/partners-licensing";

export const FAQS: Faq[] = [
  {
    id: "revalidate",
    title: "Minnesota Revalidate 2026",
    body: [
      "Minnesota Revalidate 2026 was an off-cycle Medicaid provider revalidation, required by the federal Centers for Medicare & Medicaid Services (CMS), for all providers of services designated as high risk in Governor Walz’s Oct. 29, 2025, announcement. Providers had to complete revalidation by May 31, 2026.",
      "Many providers have appealed their disenrollment determinations. The revalidation process FAQ covers notices, billing and appeals. DHS stopped updating that FAQ on Nov. 2, 2026.",
    ],
    links: [
      { label: "Revalidation process FAQ", href: "https://mn.gov/dhs/partners-and-providers/news-initiatives-reports-workgroups/minnesota-health-care-programs/provider-news/mn-revalidate-provider-faq.jsp" },
      { label: "Governor Walz’s Oct. 29, 2025, announcement", href: "https://mn.gov/governor/newsroom/press-releases/?id=1055-711001" },
    ],
  },
  {
    id: "pre-payment",
    title: "Pre-payment review",
    body: [
      "For questions about how Tribes, counties and partners may be affected by the Department of Human Services’ pre-payment review process, see the Pre-payment Review FAQ. When you email a question, say whether you are an enrolled provider, a county case manager or a county or Tribal Nation representative.",
    ],
    links: [
      { label: "Pre-payment Review FAQ", href: "https://mn.gov/dhs/partners-and-providers/news-initiatives-reports-workgroups/minnesota-health-care-programs/provider-news/pre-payment-review-faq.jsp" },
    ],
  },
  {
    id: "enrollment",
    title: "Enrollment moratoriums",
    body: [
      "The temporary enrollment moratorium has been extended for 12 categories of Medicaid services at high risk for fraud, effective July 27, 2026, through Jan. 27, 2027.",
      "A moratorium on enrolling Early Intensive Developmental and Behavioral Intervention (EIDBI) providers was previously extended through April 30, 2027.",
      "The Jan. 8, 2026, announcement lists the services in the original moratorium.",
    ],
    links: [
      { label: "Jan. 8, 2026, enrollment moratorium announcement", href: "https://mn.gov/dhs/about-us/legislative-media/media/news/index.jsp?id=1053-719094" },
      { label: "July 15, 2026, announcement of the extension", href: "https://mn.gov/dhs/about-us/legislative-media/media/news/index.jsp?id=1053-759850" },
    ],
  },
  {
    id: "hcbs-245d",
    title: "245D (HCBS) licensing moratorium",
    body: [
      "A temporary licensing moratorium on DHS Home and Community-Based Services (HCBS) is in effect from Jan. 1, 2026, through Dec. 31, 2027.",
      "Exception requests go to DHS through each lead agency’s or Tribal Nation’s designated 245D moratorium liaison. The FAQ explains how the process works.",
    ],
    links: [
      { label: "245D (HCBS) licensing moratorium FAQ", href: `${LICENSING}/hcbs-245d/temporary-moratorium-exceptions/temporary-moratorium-exceptions-faq/` },
      { label: "245D moratorium exceptions", href: `${LICENSING}/hcbs-245d/temporary-moratorium-exceptions/` },
    ],
  },
  {
    id: "adult-day",
    title: "Adult day centers licensing moratorium",
    body: ["This temporary moratorium is effective Feb. 1, 2026, through Jan. 31, 2028. The Adult Day Centers FAQ has more information."],
    links: [
      { label: "Adult Day Centers FAQ", href: `${LICENSING}/adult-day-care/adc-temporary-moratorium-exceptions-faqs/` },
      { label: "Adult day care licensing", href: `${LICENSING}/adult-day-care/` },
    ],
  },
];

export const MORE_UPDATES: Link = { label: "Fighting fraud, waste and abuse (DHS program integrity)", href: "https://mn.gov/dhs/program-integrity/" };

export const QUESTIONS: Question[] = [
  {
    topic: "Minnesota Revalidate 2026",
    email: "revalidation.inquiries.dhs@state.mn.us",
    note: "Only for questions about the revalidation process or a Request for More Information letter. Leave out private health and case details.",
  },
  { topic: "Pre-payment review", email: "dhs.healthcare-providers@state.mn.us" },
  { topic: "Exceptions to the 245D (HCBS) licensing moratorium", email: "licensemoratorium.dhs@state.mn.us" },
];

export const MORE_INFO: Link[] = [
  { label: "DHS Medicaid Program Integrity page", href: "https://mn.gov/dhs/program-integrity/" },
  { label: "DCYF Program Integrity and Oversight page", href: "https://dcyf.mn.gov/program-integrity-and-oversight" },
];

export const STAY_INFORMED = {
  body: "To stay informed about Department of Human Services program integrity work, better understand the county role and get ongoing updates and resources, sign up for the Program Integrity email list.",
  link: { label: "Sign up for the Program Integrity email list", href: "https://public.govdelivery.com/accounts/MNDHS/subscriber/new?topic_id=MNDHS_596" } as Link,
};

export const ORIGINAL: Link = { label: "Program Integrity on MinnesotaPartnerLink", href: PARTNERLINK_URL };

/** Every address on the page, for checks. */
export const ALL_LINKS: Link[] = [
  ...CHANNELS.flatMap((c) => c.links),
  ...FAQS.flatMap((f) => f.links),
  MORE_UPDATES,
  ...MORE_INFO,
  STAY_INFORMED.link,
  ORIGINAL,
];

/* ------------------------------------------------------------------ */
/* Course layout (Gary, Dec 13 2026): the same content set out like a  */
/* One DSD Learn training, with numbered parts, slides, checks and     */
/* reflection. Checks coach; they never mark.                          */
/* ------------------------------------------------------------------ */

export type Scene = { id: string; figure: string; onScreen: string[]; text: string[]; contacts?: Contact[]; links?: Link[] };
export type CheckOption = { id: string; text: string; strong: boolean; feedback: Array<{ style: string; text: string }> };
export type Segment = { id: string; title: string; minutes: number; scenes: Scene[]; check?: { prompt: string; options: CheckOption[] }; reflection: string[] };

export const COURSE = {
  title: "Program integrity for county and Tribal workers",
  subtitle: "Recognizing when to report a concern about public funds, knowing where it goes, and finding the current rules",
  meta: "Foundational · County and Tribal human services staff · about 15 minutes",
};

export const OBJECTIVES = [
  "Describe the county and Tribal worker’s role as a trusted partner to program recipients, DHS and DCYF.",
  "Recognize when information a recipient shares should be reported as possible fraud, waste or abuse of public funds.",
  "Report a concern to the right agency by tip form, email or phone.",
  "Find the current rules on revalidation, pre-payment review and the enrollment and licensing moratoriums, and know where to send a question.",
];

const faq = (id: string) => FAQS.find((f) => f.id === id)!;

export const SEGMENTS: Segment[] = [
  {
    id: "role",
    title: "Your role and when to report",
    minutes: 3,
    scenes: [
      {
        id: "partners",
        figure: "C2",
        onScreen: ["Counties have the most direct access to people served", "Trusted partners to recipients, DHS and DCYF"],
        text: [INTRO.context],
      },
      {
        id: "when",
        figure: "C7",
        onScreen: ["A recipient shares something that could point to fraud", "Report it right away"],
        text: REPORT.body,
      },
    ],
    check: {
      prompt: "During a routine call, a program recipient mentions something about a provider that could point to misuse of public funds. What fits the guidance best?",
      options: [
        {
          id: "report",
          text: "Report it right away through the fraud reporting tip form, email or phone line, and let the agency review it.",
          strong: true,
          feedback: [{ style: "coach", text: "This follows the guidance. County and Tribal workers are asked to report this kind of information right away, and the agency reviews each report. You don’t need to decide whether fraud happened." }],
        },
        {
          id: "investigate",
          text: "Gather more evidence yourself first, so the report is solid before anyone at the state sees it.",
          strong: false,
          feedback: [{ style: "coach", text: "The guidance asks for a prompt report rather than an investigation by the worker. The agency decides what follow-up is needed, and it may contact you for more information." }],
        },
        {
          id: "wait",
          text: "Wait to see whether the same concern comes up again, since one comment may not mean anything.",
          strong: false,
          feedback: [{ style: "coach", text: "The guidance asks workers to report right away when they hear something that could be related to fraud, waste or abuse, and to leave the assessment to the agency." }],
        },
      ],
    },
    reflection: [
      "What kinds of comments from the people you serve would you want to report, and which would you check with your supervisor first?",
      "How can you keep a report factual: what was said, by whom and when, without adding your own conclusion?",
    ],
  },
  {
    id: "report",
    title: "Where a report goes",
    minutes: 3,
    scenes: CHANNELS.map((c, i) => ({
      id: "channel-" + i,
      figure: i === 0 ? "C2" : "C7",
      onScreen: [c.title],
      text: [c.intro],
      contacts: c.contacts,
      links: c.links,
    })),
    check: {
      prompt: "You aren’t sure whether the program in question is run by DHS or DCYF. What can you do?",
      options: [
        {
          id: "tip-form",
          text: "Use the fraud reporting tip form, which the guidance says can be used to report suspected fraud at either agency.",
          strong: true,
          feedback: [{ style: "coach", text: "Yes. The guidance names the tip form as the way to report suspected fraud at either agency, so you don’t need to sort out the program first." }],
        },
        {
          id: "hold",
          text: "Hold the report until you can confirm which agency is responsible, so it reaches the right office.",
          strong: false,
          feedback: [{ style: "coach", text: "Holding it delays the report. The tip form covers either agency, and DHS says all reports are forwarded to the appropriate office for review." }],
        },
        {
          id: "both",
          text: "Call both hotlines with the same report, to be sure someone acts on it.",
          strong: false,
          feedback: [{ style: "coach", text: "One report through the tip form is enough, since the form covers either agency. Keep a note of when you reported in case the agency contacts you for more information." }],
        },
      ],
    },
    reflection: ["Where will you keep these contacts so they are at hand when someone shares a concern?"],
  },
  {
    id: "rules",
    title: "Current rules and moratoriums",
    minutes: 6,
    scenes: ["revalidate", "pre-payment", "enrollment", "hcbs-245d", "adult-day"].map((id, i) => {
      const f = faq(id);
      return { id: f.id, figure: i % 2 ? "C7" : "C2", onScreen: [f.title], text: f.body, links: f.links };
    }),
    check: {
      prompt: "A provider in your county asks how to request an exception to the 245D (HCBS) licensing moratorium. What fits the guidance?",
      options: [
        {
          id: "liaison",
          text: "Explain that exception requests go to DHS through the lead agency’s or Tribal Nation’s designated 245D moratorium liaison, and point them to the FAQ.",
          strong: true,
          feedback: [{ style: "coach", text: "That matches the DHS FAQ. Requests come through the designated liaison, and questions about exceptions can go to licensemoratorium.dhs@state.mn.us." }],
        },
        {
          id: "apply",
          text: "Tell them to apply for a new license as usual, since the moratorium only affects some programs.",
          strong: false,
          feedback: [{ style: "coach", text: "New 245D HCBS license applications are paused from Jan. 1, 2026, through Dec. 31, 2027. The exception process runs through the designated liaison." }],
        },
        {
          id: "email-direct",
          text: "Have the provider send their exception request straight to DHS by email.",
          strong: false,
          feedback: [{ style: "coach", text: "DHS takes exception requests through each lead agency’s or Tribal Nation’s 245D moratorium liaison. The email address is for questions about exceptions." }],
        },
      ],
    },
    reflection: [
      "Which of these rules comes up most in your work? Where would you check the current dates before answering someone?",
    ],
  },
  {
    id: "questions",
    title: "Getting answers and staying informed",
    minutes: 3,
    scenes: [
      {
        id: "ask",
        figure: "C2",
        onScreen: ["Revalidation, pre-payment review and 245D exceptions each have their own address"],
        text: [
          "Please review the FAQs before you send a new question.",
          "The revalidation address is only for questions about the revalidation process or a Request for More Information letter. Leave out private health and case details.",
        ],
        contacts: QUESTIONS.map((q) => ({ label: q.topic, value: q.email, href: "mailto:" + q.email })),
      },
      {
        id: "more",
        figure: "C7",
        onScreen: ["Each agency has a program integrity page", "Sign up for the Program Integrity email list"],
        text: [STAY_INFORMED.body],
        links: [...MORE_INFO, MORE_UPDATES, STAY_INFORMED.link],
      },
    ],
    reflection: ["Who on your team should also have these contacts and the email list?"],
  },
];

export const ACTION_PLAN = [
  "Save the DHS and DCYF reporting contacts where you and your team can find them quickly.",
  "When a recipient shares something that could point to fraud, waste or abuse, report it right away and note only what was said.",
  "Before answering a provider’s question about revalidation, pre-payment review or a moratorium, check the agency’s current FAQ.",
  "Sign up for the Program Integrity email list to hear about changes.",
];
