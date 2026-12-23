/**
 * DHS news and Minnesota Health Care Programs (MHCP) provider pages, rewritten in the application's voice.
 * Each entry links to the original mn.gov page. Figures were checked against DHS and news sources on December 3, 2026;
 * they change often, so the original page is the authority.
 * Links re-verified December 4, 2026: leadership, news releases, News from DHS, Tribal and Urban Indian Relations,
 * rulemaking, employment and the MHCP provider types index. MHCP lists provider types as sections of that one index
 * page, so the provider cards share it. The summaries were not re-checked that day.
 * Owner rule: pages never say when these were checked, so the dates stay in this comment.
 */
export type AgencyEntry = { title: string; summary: string; url: string; source: string };
export type AgencyGroup = { id: string; title: string; intro: string; entries: AgencyEntry[] };

const NEWS = "https://mn.gov/dhs/about-us/legislative-media/media/news/";
const NEWSLETTER = "https://mn.gov/dhs/about-us/outreach-engagement/news-from-human-services/";
const LEADERSHIP = "https://mn.gov/dhs/about-us/agency-employees/executive-staff-bios/";
const TRIBAL = "https://mn.gov/dhs/partners-and-providers/program-overviews/tribal-and-urban-indian-relations";
const RULEMAKING = "https://mn.gov/dhs/partners-and-providers/policies-procedures/rulemaking/";
const EMPLOYMENT = "https://mn.gov/dhs/about-us/employment/";
const INTEGRITY = "https://mn.gov/dhs/program-integrity/";
const FEDERAL = "https://mn.gov/dhs/federalchanges";
const NALOXONE = "https://mn.gov/dhs/partners-and-providers/news-initiatives-reports-workgroups/alcohol-drug-other-addictions/naloxone-standing-order/naloxone-standing-order.jsp";
const EMAIL = "https://public.govdelivery.com/accounts/MNDHS/subscriber/new?topic_id=MNDHS_591";
const MHCP_TYPES = "https://mn.gov/dhs/partners-and-providers/policies-procedures/minnesota-health-care-programs/provider/types/";
const MHCP_NEWS = "https://mn.gov/dhs/partners-and-providers/news-initiatives-reports-workgroups/minnesota-health-care-programs/provider-news/";

export const AT_A_GLANCE: AgencyEntry[] = [
  { title: "Leadership", summary: "John Connolly has served as temporary commissioner and state Medicaid director since May 2026. Shireen Gandhi returned to deputy commissioner overseeing Medicaid programming. Inspector General James Clark left the agency on December 1, 2026, in what DHS described as a planned transition.", url: LEADERSHIP, source: "DHS executive staff biographies" },
  { title: "Federal Medicaid funding", summary: "The federal Centers for Medicare & Medicaid Services (CMS) has frozen about $550 million in Minnesota Medicaid funds and, in November 2026, permanently denied more than $112 million for one quarter of 2025, citing documentation gaps. DHS is reviewing its options.", url: INTEGRITY, source: "DHS program integrity" },
  { title: "Proposed restructuring", summary: "In March 2026 the governor proposed moving Medical Assistance eligibility work to DHS and studying how the state, counties and Tribal Nations share human services. The proposal needs legislative approval.", url: NEWS, source: "DHS news releases" },
];

export const GROUPS: AgencyGroup[] = [
  {
    id: "news",
    title: "News and agency updates",
    intro: "Where DHS shares announcements, fraud-prevention work and changes coming from federal law. Useful for keeping your own work aligned with what the agency is saying publicly.",
    entries: [
      { title: "News from DHS", summary: "The agency’s monthly newsletter, with leadership news, program changes and events.", url: NEWSLETTER, source: "DHS department news updates" },
      { title: "News releases and media advisories", summary: "Official announcements to the public and media, including program integrity actions and leadership changes.", url: NEWS, source: "DHS news releases" },
      { title: "Bulletins", summary: "Email bulletins and e-memos to partners, providers and staff. You can subscribe to the topics that relate to your work.", url: EMAIL, source: "GovDelivery" },
      { title: "Program integrity updates", summary: "DHS has named 14 Medicaid services high-risk, which means extra screening when providers enroll and revalidate. These include EIDBI autism services, Adult Day Services, Community First Services and Supports, Integrated Community Supports and nonemergency medical transportation. In 2025 DHS placed 490 payment withholds, more than three times the 2024 number. To report suspected Medicaid fraud, call 651-431-2650 or 800-657-3750.", url: INTEGRITY, source: "mn.gov/dhs/program-integrity" },
      { title: "Federal Medicaid changes", summary: "The 2025 federal budget law (H.R. 1) changes Medical Assistance. Starting January 1, 2027, some adults ages 21 to 64 who do not live with their children will need to meet work or community engagement requirements, and some enrollees will renew every six months. Retroactive coverage is also shorter. Exemptions include people who are medically frail.", url: FEDERAL, source: "mn.gov/dhs/federalchanges" },
      { title: "Naloxone ordering program", summary: "DHS provides free naloxone to eligible organizations, including DHS-licensed programs, schools and Tribal Nations. Naloxone from the program may not be sold. Questions go to minnesota_naloxone_portal.dhs@state.mn.us.", url: NALOXONE, source: "mn.gov/dhs" },
      { title: "Tribal and Urban Indian Relations", summary: "Government-to-government consultation with Minnesota’s 11 Tribal Nations and partnership with urban American Indian organizations.", url: TRIBAL, source: "DHS Tribal and Urban Indian Relations" },
      { title: "Rulemaking notices", summary: "Formal notices when DHS proposes or adopts administrative rules, with information about public comment.", url: RULEMAKING, source: "DHS rulemaking" },
      { title: "Careers, Career Connect and the Diversity Scoop", summary: "Job postings and hiring events, along with the agency’s newsletter on diversity, inclusion and belonging.", url: EMPLOYMENT, source: "DHS employment" },
    ],
  },
  {
    id: "providers",
    title: "Minnesota Health Care Programs providers",
    intro: "How Medical Assistance and MinnesotaCare work with each kind of enrolled provider. Each original page covers eligibility, covered services, billing and policy. The 14 high-risk services are noted where they apply.",
    entries: [
      { title: "Medical and clinical care", summary: "Physicians and clinics, hospitals, chiropractors, dental, vision, audiologists and hearing aid dispensers, pharmacies, immunizations and rehabilitation therapies.", url: MHCP_TYPES, source: "MHCP provider types" },
      { title: "Children and families", summary: "Child and Teen Checkups, Minnesota’s well-child screening benefit. School districts billing for services in a student’s Individualized Education Program. Early Intensive Developmental and Behavioral Intervention (EIDBI), the autism benefit for people under 21, which is high-risk.", url: MHCP_TYPES, source: "MHCP provider types" },
      { title: "Reproductive health", summary: "Family planning, reproductive health services and doula services from certified doulas.", url: MHCP_TYPES, source: "MHCP provider types" },
      { title: "Behavioral health", summary: "Mental health and substance use disorder services. Adult rehabilitative mental health services, Assertive Community Treatment, intensive residential treatment and recovery peer support are high-risk.", url: MHCP_TYPES, source: "MHCP provider types" },
      { title: "Disability and long-term services", summary: "Waivers such as CADI, DD, Brain Injury, CAC and the Elderly Waiver; Day Training and Habilitation; home care and personal care, now Community First Services and Supports (high-risk); hospice; nursing facilities and ICF-DD.", url: MHCP_TYPES, source: "MHCP provider types" },
      { title: "Housing services", summary: "Housing Stabilization Services ended October 31, 2025, after DHS terminated the program because of fraud. The page covers housing-related services that remain.", url: MHCP_TYPES, source: "MHCP provider types" },
      { title: "Transportation", summary: "Rides to covered health care. Nonemergency medical transportation is high-risk.", url: MHCP_TYPES, source: "MHCP provider types" },
      { title: "Plans, partners and billing", summary: "Managed care plans, county and Tribal human services, clearinghouses that submit claims for providers, and Integrated Health Partnerships under the Health Care Delivery System.", url: MHCP_TYPES, source: "MHCP provider types" },
      { title: "MHCP provider news", summary: "Current notices for enrolled providers, including revalidation, training and billing changes.", url: MHCP_NEWS, source: "mn.gov/dhs" },
    ],
  },
];
