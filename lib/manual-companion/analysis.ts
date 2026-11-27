/** Aggregate practice calculations. Never accepts person-level records. */
export const HEADERS = ['lead_agency','agency_type','delivery_model','region','people_served','cm_fte','cm_vacant_fte','median_days_to_assignment','transfers_total','transfers_with_gap','grievances','grievances_resolved_30d'] as const;
export type AggregateRow = Record<(typeof HEADERS)[number], string>;
export function parseCsv(text: string): string[][] {
  if (text.length > 500_000) throw new Error('Use a file smaller than 500 KB.');
  const rows: string[][]=[]; let row:string[]=[], value='', quoted=false, ended=false;
  const field=()=>{row.push(value.trim());value='';ended=false;};
  const line=()=>{field();if(row.some(Boolean))rows.push(row);row=[];if(rows.length>1001)throw new Error('Use no more than 1,000 aggregate rows.');};
  for(let i=0;i<text.length;i++){const c=text[i];
    if(quoted){if(c==='"'){if(text[i+1]==='"'){value+='"';i++;}else{quoted=false;ended=true;}}else value+=c;}
    else if(c==='"'){if(value.trim()||ended)throw new Error('Check the quotation marks in the CSV.');quoted=true;}
    else if(c===',')field();else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;line();}
    else if(ended&&!/\s/.test(c))throw new Error('Check the text after a closing quotation mark.');else value+=c;
  }
  if(quoted)throw new Error('A quoted CSV field is missing its closing quotation mark.');
  if(value||row.length)line();return rows;
}
export function nonnegative(value:string, integer=false): number|null {
  if(!value.trim())return null;
  const n=Number(value);if(!Number.isFinite(n)||n<0||n>1e12||(integer&&!Number.isSafeInteger(n)))throw new Error(integer?'Use a whole count of zero or more.':'Use a number of zero or more.');return n;
}
export function readAggregates(text:string):AggregateRow[]{
  if(!text.trim())return [];
  const [headers,...rows]=parseCsv(text.replace(/^\uFEFF/,''));
  if(headers.length!==HEADERS.length||new Set(headers).size!==HEADERS.length||HEADERS.some(k=>!headers.includes(k)))throw new Error('Use the supplied template columns only. Do not upload case or person records.');
  const seen=new Set<string>();return rows.map((r,i)=>{
    if(r.length!==headers.length)throw new Error(`Row ${i+2}: the number of columns does not match the template.`);
    const o=Object.fromEntries(headers.map((h,j)=>[h,r[j]])) as AggregateRow;
    if(HEADERS.slice(0,4).some(k=>!o[k]))throw new Error(`Row ${i+2}: add the agency, type, model and region.`);
    if(seen.has(o.lead_agency.toLocaleLowerCase()))throw new Error(`Row ${i+2}: use one row per lead agency for the same reporting period.`);seen.add(o.lead_agency.toLocaleLowerCase());
    for(const k of HEADERS.slice(4)){try{nonnegative(o[k],!['cm_fte','cm_vacant_fte','median_days_to_assignment'].includes(k));}catch{throw new Error(`Row ${i+2}: check ${k.replaceAll('_',' ')}.`);}}
    for(const [part,total] of [['transfers_with_gap','transfers_total'],['grievances_resolved_30d','grievances']] as const){if(o[part]!==''&&(o[total]===''||+o[part]>+o[total]))throw new Error(`Row ${i+2}: ${part.replaceAll('_',' ')} must not exceed its total.`);}
    return o;
  });
}
export function safeCsvCell(value:unknown):string {let s=String(value??'');if(/^[\s]*[=+\-@]/.test(s.normalize('NFKC'))||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
export function csv(rows:unknown[][]){return rows.map(r=>r.map(safeCsvCell).join(',')).join('\r\n');}
export function thresholdValue(s:string):number {const n=nonnegative(s,true);if(n===null||n<2||n>100)throw new Error('Choose a small-count threshold from 2 to 100.');return n;}
function hiddenCount(n:number,t:number){return n<t;}
export function wilson(x:number,n:number):[number,number,number]|null{if(!Number.isSafeInteger(x)||!Number.isSafeInteger(n)||n<=0||x<0||x>n)return null;const z=1.96,p=x/n,d=1+z*z/n,c=(p+z*z/(2*n))/d,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;return [p,Math.max(0,c-h),Math.min(1,c+h)];}
const percent=(n:number)=>(100*n).toFixed(1)+'%';
export function protectedRate(x:number|null,n:number|null,t:number):string{
  if(x===null||n===null)return 'Not provided';if(n===0)return 'No events recorded';
  if(hiddenCount(n,t)||hiddenCount(x,t)||hiddenCount(n-x,t))return 'Hidden: small counts';
  const w=wilson(x,n);return w?`${percent(w[0])} (95% range ${percent(w[1])}–${percent(w[2])})`:'Check counts';
}
export type Comparison={group:string;agencies:string;people:string;caseload:string;vacancy:string;assignment:string;gaps:string;grievances:string};
export function compareAggregates(rows:AggregateRow[],key:'delivery_model'|'region',threshold:number):Comparison[]{
  const groups=new Map<string,AggregateRow[]>();for(const r of rows)groups.set(r[key],[...(groups.get(r[key])||[]),r]);
  const sum=(rs:AggregateRow[],k:keyof AggregateRow):number|null=>rs.some(r=>r[k]==='')?null:rs.reduce((n,r)=>n+Number(r[k]),0);
  return [...groups].map(([group,rs])=>{
    const people=sum(rs,'people_served'),fte=sum(rs,'cm_fte'),vac=sum(rs,'cm_vacant_fte');
    const sensitive=people===null||hiddenCount(people,threshold);
    // Agency medians cannot be pooled into a population median. Show their range only.
    const days=rs.map(r=>nonnegative(r.median_days_to_assignment));
    return {group,agencies:String(rs.length),people:people===null?'Not provided':sensitive?'Hidden: small counts':String(people),
      caseload:sensitive?'Hidden: small counts':fte===null?'Not provided':fte===0?'No staffed FTE':(people!/fte).toFixed(1),
      vacancy:vac===null||fte===null?'Not provided':vac+fte===0?'No positions recorded':percent(vac/(vac+fte)),
      assignment:sensitive?'Hidden: small counts':days.some(n=>n===null)?'Not provided':`${Math.min(...days as number[])}–${Math.max(...days as number[])} days (range of agency medians)`,
      gaps:protectedRate(sum(rs,'transfers_with_gap'),sum(rs,'transfers_total'),threshold),
      grievances:protectedRate(sum(rs,'grievances_resolved_30d'),sum(rs,'grievances'),threshold)};
  });
}
export function riskComparison(aText:string,nText:string,bText:string,mText:string,t:number):string{
  const a=nonnegative(aText,true),n=nonnegative(nText,true),b=nonnegative(bText,true),m=nonnegative(mText,true);
  if([a,n,b,m].some(v=>v===null))return 'Enter both outcome counts and both group totals.';
  if(n===0||m===0||a!>n!||b!>m!)throw new Error('Each group needs a positive total; its outcome count cannot exceed that total.');
  if([a!,n!-a!,b!,m!-b!,n!,m!].some(v=>hiddenCount(v,t)))return 'Hidden: small outcome or complementary counts. No rates or ratio are exported.';
  const r=(a!/n!)/(b!/m!),se=Math.sqrt(1/a!-1/n!+1/b!-1/m!);
  return `Group A: ${percent(a!/n!)}; group B: ${percent(b!/m!)}. Risk ratio ${r.toFixed(2)} (approximate 95% range ${Math.exp(Math.log(r)-1.96*se).toFixed(2)}–${Math.exp(Math.log(r)+1.96*se).toFixed(2)}). A ratio above 1 means the selected outcome is more common in A. Whether that is desirable depends on the outcome. This comparison does not establish a cause.`;
}
export function representation(service:string,enrolled:string):string{const a=nonnegative(service),b=nonnegative(enrolled);if(a===null||b===null)return 'Enter both percentages.';if(a>100||b>100||b===0)throw new Error('Use percentages from 0 to 100 and an enrolled share above zero.');return `Representation ratio ${(a/b).toFixed(2)}. This compares shares, not individual outcome rates.`;}
export function scoreCoverage(areas:string[],scores:Record<string,string>,weights:Record<string,string>){let score=0,total=0,completed=0;for(const a of areas){const w=Number(weights[a]||1),s=Number(scores[a]);if(![1,2,3].includes(w))throw new Error('Weights must be 1, 2 or 3.');total+=5*w;if(scores[a]){if(![1,2,3,4,5].includes(s))throw new Error('Scores must be 1 through 5.');completed++;score+=s*w;}}return {completed,total:areas.length,percent:completed===areas.length&&total?100*score/total:null};}
export function costRange(low:string,mid:string,high:string){const a=nonnegative(low),b=nonnegative(mid),c=nonnegative(high);if((a!==null&&b!==null&&a>b)||(b!==null&&c!==null&&b>c)||(a!==null&&c!==null&&a>c))throw new Error('Keep the low estimate at or below the middle and high estimates.');return [a,b,c].map(n=>n===null?'Open question':'$'+n.toLocaleString('en-US')).join(' / ');}
export function scenarioDifference(amount:string,limit:string){const a=nonnegative(amount),b=nonnegative(limit);if(a===null||b===null)return 'Enter both practice amounts.';return `${Math.max(0,a-b)} above the practice threshold. This is not an eligibility or authorization decision.`;}
export function scanText(text:string){const patterns:Record<string,RegExp>={lang:/interpret|translat|language|\bASL\b|CLAS/gi,access:/accessib|accommodat|plain language|communication|assistive/gi,burden:/deadline|signature|submit|form|paperwork/gi,geo:/rural|greater minnesota|metro|travel|region|county/gi,tribal:/tribal|tribe|sovereign/gi,choice:/informed choice|olmstead|person.centered|right to take risk|choice/gi};return {words:text.trim()?text.trim().split(/\s+/).length:0,hits:Object.fromEntries(Object.entries(patterns).map(([k,re])=>[k,(text.match(re)||[]).length])),days:[...new Set(text.match(/\b\d+\s+(?:calendar |business )?days\b/gi)||[])],forms:[...new Set(text.match(/DHS-\d{3,5}[A-Z]?/g)||[])],citations:[...new Set(text.match(/(?:Minn\.\s*Stat\.\s*(?:§+\s*)?[\dA-Z.]+|\d+\s*C\.F\.R\.\s*§?\s*[\d.]+)/g)||[])]};}

