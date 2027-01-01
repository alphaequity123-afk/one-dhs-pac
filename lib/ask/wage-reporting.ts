import type { AskResult } from "./ask";

// Keep the authority separate from the Employment First data tables and the DWRS cost reports.
const wageStatute = {
  slug: "mn-statute-256b-4906",
  title: "Minnesota Statutes, section 256B.4906 · Subminimum wages in home and community-based services reporting",
  sourceUrl: "https://www.revisor.mn.gov/statutes/cite/256B.4906",
  parentTitle: "Minnesota Office of the Revisor of Statutes",
  excerpt: "Paragraph (a) identifies the providers and people covered. Paragraphs (b) and (c) describe the information and format. Paragraph (d) sets annual reporting and allows at least 30 calendar days after notice of the due date. Paragraph (e) protects identifiable data.",
};
const costReporting = {
  slug: "mn-statute-256b-4914-10a",
  title: "Minnesota Statutes, section 256B.4914, subdivision 10a · Reporting and analysis of cost data",
  sourceUrl: "https://www.revisor.mn.gov/statutes/cite/256B.4914#stat.256B.4914.10a",
  parentTitle: wageStatute.parentTitle,
  excerpt: "Subdivision 10a describes provider cost data used to study the cost of services under the Disability Waiver Rate System.",
};
const publishedReports = {
  slug: "mn-employment-first-14c",
  title: "Employment First data dashboards · 14(c) subminimum wage reports",
  sourceUrl: "https://mn.gov/dhs/partners-and-providers/news-initiatives-reports-workgroups/long-term-services-and-supports/employment-first/employment-first-data-dashboards/",
  parentTitle: "Minnesota Department of Human Services",
  excerpt: "DHS publishes subminimum wage counts by county and provider and identifies section 256B.4906 as the statutory authority for reporting.",
};

export function isWageSource(citation: { slug: string; sourceUrl?: string | null }) {
  return [wageStatute, costReporting, publishedReports].some(s => s.slug === citation.slug && s.sourceUrl === citation.sourceUrl);
}

const words = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const section = /\b256 ?b ?4906\b/;
const subject = /\b(?:14 ?c|sub ?minimum wages?)\b/;
const reporting = /\b(?:reporting|annual(?:ly)?|yearly|deadline|due date|report (?:to|each|every|annually|subminimum)|(?:must|to|who|providers?) report|report requirements?)\b/;
const authority = /\b(?:statutes?|statutory|legal authority|legal basis|policy|law|paragraph|provision)\b/;
const figures = /\b(?:figures|counts?|how many|numbers|percentage|rates?|earnings|trends?|by (?:county|provider)|spreadsheets?|data reports?)\b/;
// A pronoun by itself is too broad to carry the previous topic into an unrelated task.
const continuation = /\b(?:(?:it|that|this) (?:due|require\w*|apply|cover\w*)|(?:the|this|that) (?:law|policy|statute|report|deadline|due date)$|(?:the|this|that) report is late|who (?:must|has to) report|which providers (?:must|need|have|are)|what (?:data|information|fields).*(?:submit|report|include|required))\b/;

function asksForReporting(q: string): boolean {
  if (section.test(q)) return true;
  if (!subject.test(q)) return false;
  // Federal certificate applications and published counts have their own sources.
  if (/\b(?:federal|us dol|u s department of labor|flsa)\b/.test(q) && !/\b(?:minnesotas?|mn|dhs|hcbs)\b/.test(q)) return false;
  if (/\b(?:renew\w*|applying for|apply for)\b/.test(q) && /\b(?:certificate|permit)\b/.test(q)) return false;
  if ((figures.test(q) || /\b(?:data dashboards?|download|published reports?|annual reports?)\b/.test(q)) && !authority.test(q)) return false;
  return reporting.test(q) || (authority.test(q) && /\b(?:reports?|providers?|hcbs|dhs|minnesotas?|mn)\b/.test(q));
}

/** A short statutory lookup needs the text of the law, even if no search service is available. */
export function wageReportingAnswer(question: string, previous = ""): AskResult | undefined {
  const q = words(question);
  const followUp = !subject.test(q) && !section.test(q) && continuation.test(q) &&
    !/^(?:new (?:topic|question)|unrelated|separately|switching)\b/.test(q) && !figures.test(q) &&
    !/\b(?:dwrs|cost reporting|employment first|dashboard|equity policy)\b/.test(q) && asksForReporting(words(previous));
  if (!asksForReporting(q) && !followUp) return;
  if (/\b(?:my (?:document|file)|this (?:chart|table|page|graph|document)|in the attachment)\b/.test(q)) return;

  const sources = [wageStatute];
  const parts = [
    "Open **Minnesota Statutes, section 256B.4906** in Sources. Paragraph (d) requires covered providers to report subminimum wages to the commissioner of human services annually. [1]",
  ];
  if (/\b(?:dwrs|waiver rates?|cost report\w*|256 ?b ?4914)\b/.test(q)) {
    sources.push(costReporting);
    parts.push("For Disability Waiver Rate System (DWRS) cost reporting, see section 256B.4914, subdivision 10a. It addresses the cost of providing waiver services. [2]");
  }
  if (/\b(?:employment first|dashboards?|published (?:figures|reports?))\b/.test(q)) {
    sources.push(publishedReports);
    parts.push("DHS publishes county and provider figures in the 14(c) reports on its Employment First data dashboards. [" + sources.length + "]");
  }
  parts.push("Paragraph (a) of section 256B.4906 covers home and community-based services providers under section 256B.092 or 256B.49 that held a federal 14(c) certificate or a Minnesota permit under section 177.28 on August 1, 2023. They report on each person they pay subminimum wages now or paid those wages on that date. [1]");
  if (/\b(?:information|fields?|data|include|what (?:must|do|should)|privacy|private|confidential|submit|paragraph [bce])\b/.test(q)) {
    parts.push("Paragraphs (b) and (c) specify the person’s name, birth date, race and ethnicity, disability type, and measures of employment and community participation. The commissioner sets the measures and reporting format. Paragraph (e) classifies identifiable information as private. [1]");
  }
  parts.push("The commissioner sets the due date. Paragraph (d) gives providers at least 30 calendar days after notice of that date to submit the data. [1]");
  if (/\b(?:late|miss(?:ed|es|ing)?|fail(?:ure|ed|s)?|penalt\w*|reimbursement|consequences?)\b/.test(q)) {
    parts.push("Under paragraph (d), if the provider misses the deadline, the commissioner may delay Medical Assistance reimbursement until the provider submits the requested data. [1]");
  }
  if (/\b(?:paragraph f|track\w*|analy[sz]\w*|outcomes?)\b/.test(q)) {
    parts.push("Paragraph (f) directs the commissioner to analyze the data each year to track people’s employment and participation in community life. [1]");
  }
  return {
    answer: parts.join("\n\n"), outcome: "answered", related: [], retrieved: sources.length,
    timings: { program_source: 1, web_requested: 0, research_requested: 0 },
    citations: sources.map((source, i) => ({ ...source, n: i + 1, passageId: null })),
    followUps: [
      "Which data fields does section 256B.4906 require?",
      "What happens if a provider misses the annual subminimum wage reporting deadline?",
    ].filter(prompt => words(prompt) !== q),
  };
}
