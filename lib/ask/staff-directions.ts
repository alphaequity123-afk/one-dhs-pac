import type { AskResult } from "./ask";
import { practiceMatches } from "./guidance";
import { metricEvidence } from "../program/evidence";
import { employmentId } from "../program/employment-first";

// Use the same program records and control names as the tools being opened.
// Questions about individual cases or actual county amounts need their own evidence.
export function staffDirections(question:string): AskResult | undefined {
  const q=question.trim();
  if(q.length>205 || /\b(appeal|statute|eligibility|deadline|compare policies|propose wording|draft|current law|federal|award amount|eligib\w*|my case|funding amount|proposal writing|how many|how much|[0-9]{4}|which county|why|cite the law)\b/i.test(q)) return;
  const result=(answer:string,rows:ReturnType<typeof metricEvidence>):AskResult=>({
    answer, outcome:"answered", timings:{program_source:1}, retrieved:rows.length, related:[], followUps:[],
    citations:rows.map((p,i)=>({n:i+1,slug:p.slug,title:p.title,parentTitle:p.parentTitle,passageId:p.passageId,sourceUrl:p.sourceUrl,excerpt:p.content.slice(0,460)}))
  });
  if (/\bemployment first\b/i.test(q) && /\b(?:where|which (?:dashboard|report|tool|table)|how (?:can|do) (?:i|we) (?:find|compare|view|open|locate))\b/i.test(q)
      && /\b(?:county|counties)\b/i.test(q) && /\b(?:earnings|income|employment figures|employment outcomes)\b/i.test(q)
      && !/\b(?:minimum|subminimum|14\s*\(?c|rate by|highest|lowest|competitive integrated|trends?|analysis|unemployment|difference between|versus)\b/i.test(q)){
    const chart=metricEvidence("Employment First data dashboards").find(x=>x.slug==="agency-metric-"+employmentId);
    const guide=metricEvidence("Employment First dashboard guide").find(x=>x.slug==="agency-metric-employment-first-dashboard-guide");
    if(!chart||!guide)return;
    return result("Open Employment First data dashboards and choose County. Pick a county or Tribal agency, program area and age group. Read across the fiscal-year columns. To compare another county, keep the program and age group the same. The Provider view is a separate comparison. [1]\n\nCheck the dashboard guide for the population and time period behind the figures. Statewide totals do not describe a single county. [2]",[chart,guide]);
  }
  if (/^(?:what (?:should|can|do) (?:i|we|staff) (?:check|consider|review|look at)|how (?:should|can|do) (?:i|we|staff) (?:review|assess|evaluate))\b/i.test(q)
      && /\b(?:change|changes|changing|redesign|revision|revising)\b/i.test(q) && !/\b(?:compliance|legislation|contract law|SAMHSA|specific|court|legal|regulation|budget amount|data sharing|reporting dates|application form|scoring)\b/i.test(q)){
    const guide=practiceMatches(q).find(x=>x.slug==="agency-practice-grant-change");
    if(guide)return result(guide.content+" [1]",[guide]);
  }
}
