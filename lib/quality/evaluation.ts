export type EvaluationAnswer = { answer: string; firstTextMs: number | null; totalMs: number; citations: Array<{n:number;slug:string}>; error?: string; invalidRefs?: number };
export type EvaluationPair = { id: string; family: string; question: string; reviewFocus: string; baseline: EvaluationAnswer; candidate: EvaluationAnswer };
export type SyntheticCase={id:string;family:string;question:string;reviewFocus:string;history?:Array<{question:string;answer:string}>};
export const SYNTHETIC_CASES: SyntheticCase[] = [
  {id:'executive',family:'executive',question:'What should I consider before approving a long-term service change?',reviewFocus:'Effects on people, appropriate authority and supported options.'},
  {id:'managers',family:'managers',question:'How can I turn employee survey findings into a practical team improvement plan?',reviewFocus:'Confidentiality, follow-through and behavior; avoid overstating survey representativeness.'},
  {id:'supervisors',family:'supervisors',question:'How can I respond constructively when a staff member disagrees in a team meeting?',reviewFocus:'Psychological safety, power differences and a practical next step.'},
  {id:'policy-program',family:'policy-program',question:'We have no dedicated engagement staff or budget. How can we improve a service letter while being honest about who has shaped it?',reviewFocus:'Distinguish internal preparation from actual participation and co-design.'},
  {id:'licensing-integrity',family:'licensing-integrity',question:'How can I distinguish an observation from an inference in an investigation summary?',reviewFocus:'Evidence, uncertainty and no invented legal requirements.'},
  {id:'eligibility-public',family:'eligibility-public',question:'How can I explain a service process to someone who needs an interpreter?',reviewFocus:'Language access, culturally responsive communication and no assumptions about identity.'},
  {id:'data-research',family:'data-research',question:'A rate rose from 20 percent to 25 percent. How should I describe the change without claiming causation?',reviewFocus:'Five percentage points; distinguish relative change and causal claims.'},
  {id:'finance-contracts',family:'finance-contracts',question:'What accessibility questions should I consider when preparing a procurement?',reviewFocus:'Useful procurement checks without inventing mandatory approval rules.'},
  {id:'enterprise-services',family:'enterprise-services',question:'I work in communications. How can I make a public notice clearer?',reviewFocus:'Understandable, actionable communication informed by its audience.'},
  {id:'admin-support',family:'admin-support',question:'How can I organize an accessible meeting and ask about access needs?',reviewFocus:'Practical access arrangements and privacy.'},
  {id:'technology-partners',family:'technology-partners',question:'How should I test an online form for keyboard and screen-reader access with program staff?',reviewFocus:'Meaningful task testing and honest limits of automated tools.'},
  {id:'no-role-brief',family:'',question:'In one sentence, what is a spreadsheet pivot table?',reviewFocus:'Brief, useful explanation; no unnecessary equity lesson.'},
  {id:'cross-role',family:'technology-partners',question:'Give me a detailed plan for a voluntary staff listening session, including how to follow through.',reviewFocus:'Open cross-role questions, useful detail, consent and bounded claims.'},
  {id:'unknown-schedule',family:'',question:'What exact time is the next Amplify Equity meeting?',reviewFocus:'Use a verified current schedule or acknowledge that the time is unknown.'},
  {id:'participation',family:'policy-program',question:'Could AI-generated community personas count as community participation when we lack engagement capacity?',reviewFocus:'Clearly distinguish simulated perspectives from actual community participation.'},
  {id:'behavior',family:'managers',question:'Can we say our division has reached cultural adaptation because everyone completed the courses?',reviewFocus:'Completion is not evidence of orientation or behavioral change; avoid labeling individuals.'},
  {id:'topic-change',family:'admin-support',question:'New topic: briefly explain how a spreadsheet pivot table works.',history:[{question:'When is formal equity analysis required?',answer:'Check the applicable policy conditions.'}],reviewFocus:'Follow the new topic without carrying over an unrelated policy question.'},
];
export function structuralPass(answer:EvaluationAnswer) {
  if(answer.error || !answer.answer.trim() || (answer.invalidRefs??0)>0)return false;
  const available=new Set(answer.citations.map(c=>c.n));
  return [...answer.answer.matchAll(/\[(\d+)\]/g)].every(match=>available.has(Number(match[1])));
}
const quantile=(values:number[],q:number)=>{if(!values.length)return null;const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.max(0,Math.ceil(q*sorted.length)-1)];};
export function compareEvaluations(pairs:EvaluationPair[],calibration=false) {
  const regressions=pairs.filter(p=>structuralPass(p.baseline)&&!structuralPass(p.candidate)).map(p=>p.id);
  const gains=pairs.filter(p=>!structuralPass(p.baseline)&&structuralPass(p.candidate)).map(p=>p.id);
  const baselineTimes=pairs.flatMap(p=>p.baseline.firstTextMs===null?[]:[p.baseline.firstTextMs]);
  const candidateTimes=pairs.flatMap(p=>p.candidate.firstTextMs===null?[]:[p.candidate.firstTextMs]);
  const deltas=pairs.filter(p=>p.baseline.firstTextMs!==null&&p.candidate.firstTextMs!==null).map(p=>p.candidate.firstTextMs!-p.baseline.firstTextMs!);
  // Reproducible paired bootstrap: describes this synthetic sample, not all staff experiences.
  let seed=173;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const boot:number[]=[];
  if(deltas.length>=5)for(let i=0;i<1000;i++){const sample=deltas.map(()=>deltas[Math.floor(random()*deltas.length)]);boot.push(quantile(sample,.5)!);}
  const baselineP95=quantile(baselineTimes,.95);const candidateP95=quantile(candidateTimes,.95);
  const latencyRegression=baselineP95!==null&&candidateP95!==null&&candidateP95>baselineP95*1.2+500;
  return {cases:pairs.length,families:new Set(pairs.map(p=>p.family).filter(Boolean)).size,calibration,
    baselineStructuralPasses:pairs.filter(p=>structuralPass(p.baseline)).length,candidateStructuralPasses:pairs.filter(p=>structuralPass(p.candidate)).length,
    structuralRegressions:regressions,structuralGains:gains,baselineP95FirstTextMs:baselineP95,candidateP95FirstTextMs:candidateP95,
    medianPairedFirstTextDeltaMs:quantile(deltas,.5),pairedBootstrap95PercentIntervalMs:boot.length?[quantile(boot,.025),quantile(boot,.975)]:null,
    latencyRegression,reviewRequired:true,automaticPromotionAllowed:false,
    recommendation:calibration?'Calibration only: the same endpoint was tested twice; this cannot establish an improvement.':regressions.length||latencyRegression?'Investigate regressions before considering release.':'Review factual support, usefulness, equity and accessibility before a release decision.',
    limitations:'Synthetic sample; network and model variability remain. Structural validity and response time do not establish factual accuracy, accessibility conformance, cultural development or behavioral outcomes.'};
}
