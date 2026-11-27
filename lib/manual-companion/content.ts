import catalog from '../../data/manual-companion/catalog.json' with { type: 'json' };
export type ManualPage = {
 id:string;title:string;status:string;section:string;doc:string;revised:string;plain?:string;steps?:string[];mistakes?:string[];
 equity?:Record<string,string[]>;check?:string[][];courses?:string[];sourceUrl:string;sourceCheckedOn:string;sourceStatus:string;
};
export const manualCatalog=catalog;
export const manualPages=catalog.pages as ManualPage[];
export const reviewedManualPages=manualPages.filter(p=>p.status==='reviewed');
export const manualSlug=(p:ManualPage)=>`manual-companion-${p.id}`;
export const manualHref=(p:ManualPage)=>`/practice/manual-companion?section=manual&page=${p.id}`;
export function manualBody(p:ManualPage){return [p.plain??'',
 '## Steps to use',...(p.steps??[]).map((s,i)=>`${i+1}. ${s}`),
 '## Things to check',...(p.mistakes??[]).map(s=>`- ${s}`),
 '## Equity and access questions',catalog.reviewNote,...catalog.rubric.map(r=>`- ${r.name}: ${p.equity?.[r.id]?.[2]||r.ask}`),
 '## Check your understanding',...(p.check??[]).flatMap(([q,a])=>[q,a]),
 '## Related training',...(p.courses??[]).map(code=>{const c=catalog.courses.find(c=>c[0]===code);return c?`${c[1]} (${code}). Confirm current availability and requirements in TrainLink.`:code;}),
 '## Sources',`CBSM: ${p.title}\n${p.sourceUrl}`,`Public policy content checked ${catalog.checkedOn}. Review questions are suggestions, not official findings. Follow current policy for an individual decision.`,
 `DSD online training catalog\n${catalog.trainingSourceUrl}`,
 `Open the Practice Companion: ${manualHref(p)}`].join('\n\n');}
