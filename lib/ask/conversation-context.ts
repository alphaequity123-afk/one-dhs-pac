import { retrievalQuestion } from "./response-shape";
import { workRequest } from "../program/action";
import { metricEvidence } from "../program/evidence";
import { counties, groupText } from "../program/ltss";
import { practiceMatches } from "./guidance";
import decisions from "../../data/olmstead/decisions.json";
import type { AskResult } from "./ask";

const service = /\b(?:ltss|ltts|hcbs|long.term services|home and community.based services)\b/i;
const nextSelection = /^(?:(?:what|how) about\b|and\b|instead\b|same\b|now (?:show|for|switch)|switch (?:to|the)|for\b)|\b(?:same (?:county|year|group|population|period)|that (?:county|group|year))\b/i;
const dimension = /\b(?:county|counties|group|recipients|older adults?|seniors?|disabilities|dd|fiscal year|year|fy ?20\d\d|clay|ramsey|olmsted|hennepin|st\.? louis)\b/i;
const reset = /^(?:new (?:topic|question)|unrelated|switching (?:topics|gears)|separately)\b/i;

// Only the local lookup carries a chain of selections. Do not export the conversation to web search.
export function conversationQuery(question: string, history: ReadonlyArray<{question: string}>) {
  const q = question.trim();
  // Keep the selected work situation across harmless punctuation or spelling changes.
  if (q.includes("What can I do now, who can act")) {
    const normalized = q.replace(/\s+/g, " ").replace(/afterwards?[.?!]*$/i, "afterward?");
    if (workRequest(normalized)) return normalized;
  }
  const fallback = retrievalQuestion(question, history.at(-1)?.question);
  if (!history.length || reset.test(q) || !nextSelection.test(q) || !dimension.test(q)) return fallback;
  const chain = [q];
  for (const turn of history.slice(-3).reverse()) {
    const prior = turn.question.trim();
    if (service.test(prior) && /\b(?:share|percent(?:age)?|rate|proportion|how many|how much|received|receiving|used)\b/i.test(prior)) {
      return [prior, ...chain].join(" ");
    }
    if (!nextSelection.test(prior) || !dimension.test(prior) || reset.test(prior)) break;
    chain.unshift(prior);
  }
  return fallback;
}

// For a single covered fiscal-year lookup, quote the measure behind the selected dashboard link.
// Comparisons, interpretation, unlisted counties and years still go through the ordinary evidence review.
export function countyReading(query: string, question: string): AskResult | undefined {
  if (!service.test(query) || !/\b(hcbs|home and community.based services)\b/i.test(query) ||
      !/\b(share|percent(?:age)?|rate|proportion)\b/i.test(query) ||
      /\b(compare|versus|vs|why|explain|change|difference|cause|how should|what should|policy|eligib\w*|forecast|current|latest|how many|trend|statewide|ratio|both|per capita|other counties|source only)\b/i.test(question) ||
      !/^(?:what|how|and|for|same|now|switch|instead|which)\b/i.test(question.trim())) return;
  // A lookup is safe only if the whole selection uses dimensions available in the saved table.
  const remaining = query.toLowerCase()
    .replace(/\b(?:clay|hennepin|ramsey|olmsted|(?:saint|st\.?) louis) county\b/g," ")
    .replace(/\b(?:the )?same county\b/g," ")
    .replace(/\b(?:home and community.based services|long.term services and supports|people with (?:developmental|other) disabilities|older adults?|seniors?|all (?:ltss )?recipients)\b/g," ")
    .replace(/\b(?:what|how|about|and|instead|in|of|for|the|same|year|fiscal|fy|group|share|percent|percentage|proportion|rate|used|use|using|had|did|received|receive|receiving|hcbs|ltss|ltts|2020|2024)\b/g," ")
    .replace(/[ .,?!\s]/g,"");
  if (remaining || /\b(?:what|how) about\b.*\b(?:all|older|seniors?|disabilities)\b.*\b(?:and|or) (?:all|older|people|seniors?)\b/i.test(question)) return;
  if ((question.match(/\b(?:developmental|other disabilities|older adults?|seniors?|all (?:ltss )?recipients)\b/gi)?.length ?? 0) > 1) return;
  const year = [...query.matchAll(/\b(?:fy\s*|fiscal year\s*)?(20\d{2})\b/gi)].at(-1)?.[1];
  if (!year || !["2020","2024"].includes(year) || (question.match(/20\d{2}/g)?.length ?? 0) > 1) return;
  const place = [...query.matchAll(/\b(Clay|Hennepin|Olmsted|Ramsey|(?:St\.?|Saint) Louis)\s+County\b/gi)].at(-1)?.[1];
  if (!place || (question.match(/\bcounty\b/gi)?.length ?? 0) > 1) return;
  const selected = metricEvidence(query)[0];
  const match = selected?.slug.match(/^agency-ltss-outcomes-(clay|hennepin|olmsted|ramsey|st-louis)(?:-([123]))?$/);
  if (!match) return;
  const county = counties.find(c => c.key === match[1]);
  if (!county || county.name.toLowerCase().replace(".","") !== place.toLowerCase().replace("saint","st").replace(".","")) return;
  const group = Number(match[2] ?? 0);
  const label = group === 0 ? "all LTSS recipients" : groupText(group) + " receiving LTSS";
  const rate = county.rates[group][year === "2024" ? 1 : 0].toFixed(2);
  return {
    answer: "In fiscal year " + year + ", " + rate + "% of " + label + " in " + county.name + " County used home and community-based services. [1]",
    citations: [{ n: 1, passageId: selected.passageId, slug: selected.slug, title: selected.title, parentTitle: selected.parentTitle, excerpt: selected.content.slice(0,430), sourceUrl: selected.sourceUrl }],
    related: [], followUps: ["Who is included in this measure?", "What should I check before comparing counties?"],
    timings: { program_source: 1 }, retrieved: 1, outcome: "answered",
  };
}

export function unavailableChart(question: string) {
  return /\b(?:this|that|these|the current|the selected|on my screen|the displayed) (?:chart|graph|table|visual|dashboard|figure|bars|plot|selection)s?\b/i.test(question)
    && !/\b(?:create|build|prepare|design|make|write|draw|give me an example|hypothetical)\b/i.test(question);
}

export function localGuidance(query: string) {
  const matches = practiceMatches(query);
  const instructions: string[] = [];
  if (matches.some(m => m.slug === "agency-practice-home-choice")) {
    const home = decisions.find(d => d.id === "home-choice");
    if (home) instructions.push("Include the Minnesota plan's housing data project " + home.number + ", leads " + home.lead + ", and these measures in plain language. " + home.measure + " Link [Housing choice](/olmstead?case=home-choice#decision).");
  }
  if (matches.some(m => m.slug === "agency-practice-workplace-access"))
    instructions.push("This is Minnesota DHS. Identify Equal Opportunity and Access, the private documentation channel and who should confirm follow-up. Link [Employee accommodation guidance](/access-and-support#equal). Avoid federal Department of Homeland Security instructions or claiming approval authority.");
  if (matches.some(m => m.slug === "agency-practice-directory-access"))
    instructions.push("Describe sampling across regions and specialties and how to repeat the check after a directory correction.");
  if (/\brondo\b/i.test(query) && /\b(?:where|learn|brief|story|history|community)\b/i.test(query))
    instructions.push("Point directly to [From Rondo to public life](/minnesota-communities/african-american#community-life), the optional community story below the course in the African American and Black Minnesotans brief.");
  if (/\b(?:hcbs|home and community.based services)\b/i.test(query) && /\b(?:approved|authorized)\b/i.test(query) && /\b(?:start|started|waiting|provider)\b/i.test(query))
    instructions.push("Check provider acceptance, ask whether service actually began, and name a follow-up owner and a check-in with the person.");
  return { guidance: instructions.join("\n"), local: instructions.length > 0 || matches.some(m => m.slug === "agency-practice-cfss-models") };
}


// Validate simple count comparisons locally before the answer guard checks calculated percentages.
// More complex tables need their labels, periods and denominators reviewed separately.
export function comparisonMath(text: string) {
  const counts = [...text.matchAll(/(?:^|\s)(\d{1,7}) of (\d{1,7})(?=[.,\s]|$)/gi)];
  if (counts.length !== 2) return "";
  const [a,b] = counts.map(m => [Number(m[1]),Number(m[2])]);
  if (a[1] <= 0 || a[1] !== b[1] || a[0] > a[1] || b[0] > b[1]) return "";
  const pct = (n:number) => Number((100*n/a[1]).toFixed(2));
  return "\nArithmetic only, if these are comparable groups. " + a[0] + " of " + a[1] + " is " + pct(a[0]) + "%. " +
    b[0] + " of " + b[1] + " is " + pct(b[0]) + "%. The gap is " + pct(Math.abs(a[0]-b[0])) + " percentage points. Verify periods and definitions before comparing.";
}
