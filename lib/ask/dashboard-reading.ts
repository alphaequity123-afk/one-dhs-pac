import { practiceMatches } from "./guidance";
import type { AskScreen, AskResult } from "./ask";
import { metricEvidence } from "../program/evidence";
import { employmentId, number, statewide } from "../program/employment-first";
import { annualTiming } from "../program/mnchoices";
import { serviceEvidence } from "../program/mnchoices-evidence";

const rate = (n: number, d: number) => (100 * n / d).toFixed(1) + "%";
const shown = (text: string, n: number) => text.replaceAll(",", "").includes(String(n));
const points = /\b(here|these|those|this|that|current view|on screen|selected|shown|the (?:chart|figures|percentages|numbers|two years)|by year)\b/i;

// Match the visible summary separately from the expanded counts.
// Never attach the statewide figures to a local filter, hidden table or live embed.
export function dashboardReading(question: string, screen: AskScreen): AskResult | undefined {
  if (screen.path !== "/work/equity-data" || !points.test(question) ||
    /\b(?:counties|county|provider|compare with|local|national|latest|forecast|predict|by program|policy|legal|law|download|translate|summary of|draft|quiz|19\d\d)\b/i.test(question)) return;
  const display = (screen.focus?.trim() || screen.text || "");
  const years: string[] = question.match(/\b20\d\d\b/g) ?? [];
  const citation = (p: ReturnType<typeof metricEvidence>[number] | undefined, answer: string, excerpt: string): AskResult | undefined => {
    if (!p) return;
    return { answer: answer + " [1]", outcome:"answered", retrieved:1, timings:{program_source:1},
      citations:[{n:1, passageId:p.passageId, slug:p.slug, title:p.title, parentTitle:p.parentTitle, sourceUrl:p.sourceUrl, excerpt}],
      followUps:[], related:[] };
  };
  const [a,,b] = statewide;
  const first = rate(a.working,a.total), last = rate(b.working,b.total);
  const contrast = number(b.working - a.working);
  const ratesVisible = /Employment First/i.test(display) && /earn(?:ing|ed)/i.test(display) &&
    [a,b].every(row => display.includes(String(row.fy)) && display.includes(rate(row.working,row.total)));
  const expanded = [a,b].every(row => shown(display,row.working) && shown(display,row.total));
  const summary = /saved figures/i.test(display) && display.includes(contrast) && /people (?:served|with earnings) grew faster/i.test(display);
  const earnings = ratesVisible && (expanded || summary);
  const brief = "From fiscal year " + a.fy + " to " + b.fy + ", " + contrast + " more people had earnings. The number served grew faster, so the share with earnings fell from " + first + " to " + last + ".";
  if (earnings && !/\b(?:county of financial responsibility|local filter|selected program|selection for|fictional example|live dashboard|selected county|county selected)\b/i.test(display) && years.every(y=>Number(y)===a.fy || Number(y)===b.fy)) {
    const p = metricEvidence("Employment First data dashboards").find(x=>x.slug==="agency-metric-"+employmentId);
    const facts = !expanded ? brief : "Minnesotans ages 16–64 with a paid service claim in the programs shown. " + [a,b].map(r =>
      "In FY " + r.fy + ", " + number(r.working) + " of " + number(r.total) + " people had earnings (" + rate(r.working,r.total) + ").").join(" ");
    if (/\b(?:competitive(?:ly)?|integrated jobs?|cie|job quality|prove|paid claim)\b/i.test(question) &&
        /\b(?:claim|earnings|jobs?|employment|cie|wages?)\b/i.test(question)) {
      const basis = citation(p,"A paid service claim puts someone in the group being counted. Only people with reported earnings count toward the percentage. " + (expanded ? "In FY " + b.fy + ", " + number(b.working) + " of " + number(b.total) + " people had earnings (" + last + "). " : "") + "The chart alone cannot establish who had a competitive integrated job.",facts);
      if (/\b(?:competitive|integrated|cie)\b/i.test(question) && basis) return withCriteria(basis);
      return basis;
    }
    if (/\bunemployment\b/i.test(question)) {
      return citation(p,"The chart does not show a statewide unemployment rate. It covers people ages 16–64 with a paid service claim in the listed programs. A person without recorded earnings may be outside the labor force. Subtracting the earnings percentage from 100 would give a misleading result.",facts);
    }
    if (!/\b(?:other|compare to|next year|average|per month|per hour|minimum wage|eligibility|caused|race|region|by age)\b/i.test(question) && /\b(?:rose|fell|increase\w*|decrease\w*|percentages?|shares?|went down|grew|changed?|difference|trend|faster)\b/i.test(question) &&
        (years.length===0 || years.includes(String(a.fy)) && years.includes(String(b.fy)))) {
      const change = !expanded ? brief : "From fiscal year " + a.fy + " to " + b.fy + ", " + contrast + " more people had earnings (" + number(a.working) + " to " + number(b.working) + "). The number of people with a paid service claim grew faster, from " + number(a.total) + " to " + number(b.total) + ", so the share with earnings fell from " + first + " to " + last + ".";
      const step = /\b(?:next|what should|check|follow.up|team)\b/i.test(question) ? "\n\nCompare the same programs and age groups in each year. Then check how many people who asked for employment support got a first paycheck within 90 days, keeping unknown outcomes separate." : "";
      return citation(p,change+step,facts);
    }
  }
  if (/MnCHOICES/i.test(display) && /\b(?:missing|figures|rates?|percentages?|changed|timing|years?)\b/i.test(question) &&
      !/\b(?:earnings?|jobs?|employment|reassessment|deadline|requirement|compliance|eligible|wait time|average|timeline|should|advice|how many are waiting)\b/i.test(question) &&
      annualTiming.every(r=>display.includes(String(r.year)) && shown(display,r.within) && display.includes(rate(r.within,r.within+r.later))) &&
      years.every(y=>annualTiming.some(r=>r.year===Number(y)))) {
    const p = serviceEvidence("mnchoices assessment completion dashboard")[0];
    const facts = annualTiming.map(r=>"In "+r.year+", "+number(r.within)+" of "+number(r.within+r.later)+" ("+rate(r.within,r.within+r.later)+") were completed within 20 working days.").join(" ");
    return citation(p, "The timing chart covers completed initial assessments by counties and Tribal Nations. " + facts + " It leaves out people still waiting for an assessment, reassessments and managed care organizations.",p?.content.slice(0,490) || facts);
  }
}

const criteria = "For a full-time or part-time employee, check at least the applicable minimum wage and comparable pay for similar work, skills and experience. Compare benefits and advancement opportunities with those of peers without disabilities. Check whether the employee interacts with people without disabilities in the workplace.";
function withCriteria(basis: AskResult) {
  basis.answer += "\n\n" + criteria + " [2]";
  basis.citations.push({n:2, passageId:null, slug:"web-2", title:"Competitive integrated employment", parentTitle:"U.S. Department of Labor", sourceUrl:"https://www.dol.gov/agencies/odep/program-areas/cie", excerpt:criteria});
  basis.retrieved++;
  return basis;
}

// Answer narrow definitions and immediate practice questions from reviewed staff guidance.
// Personal cases, legal interpretations and requests for further analysis use the ordinary review.
export function practiceDefinitions(question: string): AskResult | undefined {
  if (question.length>180 || /\b(?:my|our|case number|federal law|statut\w*|deadlines?|appeal period|exceptions?|compare|draft|make|design|why|eligib\w*|resident name|summari[sz]e|translation|quiz)\b/i.test(question)) return;
  const p=practiceMatches(question).find(r=>r.slug==="agency-practice-employment-definition" || r.slug==="agency-practice-provider-exit");
  if (!p) return;
  const result=(text:string): AskResult=>({answer:text+" [1]", outcome:"answered", retrieved:1, timings:{program_source:1},related:[],followUps:[],
    citations:[{n:1,passageId:p.passageId,slug:p.slug,title:p.title,parentTitle:p.parentTitle,sourceUrl:p.sourceUrl,excerpt:p.content.slice(0,450)}]});
  if (p.slug==="agency-practice-employment-definition" && /\b(?:what (?:is|does|counts)|define|definition|means?)\b/i.test(question)) {
    return withCriteria(result("Employment First groups people by employer type and reported earnings. Its competitive employer category includes community businesses, schools and self-employment. An employer label or earnings alone cannot tell you whether a person has competitive integrated employment."));
  }
  if (p.slug==="agency-practice-provider-exit" && /^(?:what (?:can|should|do)|how (?:can|should|do))\b/i.test(question.trim()) &&
      /\b(?:staff|team|we|case manager)\b/i.test(question) && !/\b(?:benefit|enrollment|appeal|compliance|lease|eviction|suspension|date|rule|rights|when must)\b/i.test(question)) {
    return result("First, confirm what is changing. A provider ending support, a landlord ending the person’s tenancy and a change in program eligibility are separate decisions. Ask for written notice, the reason, effective date and appeal information. Involve the person and case manager promptly to arrange backup support. Escalate any immediate gap in essential care.\n\nIf chapter 245D covers the service, review Minnesota Statutes section 245D.10, subdivision 3a for the grounds, steps to avoid termination, notice and coordination requirements. Check the notice and current rules for deadlines. Confirm who will follow up and whether the person has uninterrupted support.");
  }
}
