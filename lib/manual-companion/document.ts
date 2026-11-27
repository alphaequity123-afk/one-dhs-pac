import { manualCatalog, manualPages } from './content';
import { paragraph, bullets, type ResourceDocument } from '@/lib/downloads/model';
export function manualDocument(id:string):ResourceDocument|null {
 const page=manualPages.find(p=>p.id===id&&p.status==='reviewed');if(!page)return null;
 return {title:page.title,kicker:'Practice Companion · Disability services',subtitle:'A job aid for everyday work',
 meta:[{label:'Policy content checked',value:manualCatalog.checkedOn},{label:'Use',value:'Practice guidance; follow current CBSM requirements for individual decisions.'}],
 sections:[{heading:'When to use this',blocks:[paragraph(page.plain??'')]},{heading:'Steps to use',blocks:[bullets(page.steps??[],true)]},
 {heading:'Things to check',blocks:[bullets(page.mistakes??[])]},
 {heading:'Equity and access questions',blocks:[paragraph(manualCatalog.reviewNote),bullets(manualCatalog.rubric.map(r=>`${r.name}: ${page.equity?.[r.id]?.[2]||r.ask}`))]},
 {heading:'Check your understanding',blocks:(page.check??[]).flatMap(([q,a])=>[paragraph(q),paragraph(a)])},
 {heading:'Related training',blocks:[paragraph(manualCatalog.trainingNote),bullets((page.courses??[]).map(code=>{const c=manualCatalog.courses.find(c=>c[0]===code);return c?`${c[1]} (${code})`:code;}))]}],
 sources:[{title:`CBSM: ${page.title}`,href:page.sourceUrl},{title:'DSD online training catalog',href:manualCatalog.trainingSourceUrl}],
 attribution:'One DSD / One DHS Practice Companion. Original practice guidance maintained by Gary Banks; official sources are credited separately.'};
}
