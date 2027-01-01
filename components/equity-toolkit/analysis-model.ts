// Educational comparison of two allocation rules. No individual records, scoring or approval.
export type Group={name:string; eligible:string; started:string; funding:string};
export const illustration:Group[]=[
  {name:"Region A",eligible:"200",started:"160",funding:"720000"},
  {name:"Region B",eligible:"200",started:"80",funding:"480000"}
];
export const money=(n:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(n);
export const pct=(n:number)=>Number(n.toFixed(2)).toLocaleString("en-US");
const sum=(v:number[])=>v.reduce((t,n)=>t+n,0);
const amount=(s:string)=>/^\d+$/.test(s.trim())?Number(s):NaN;
// Assign remaining whole dollars by largest remainder, breaking ties in row order.
function allocate(total:number,shares:number[]){
  const raw=shares.map(s=>s*total),out=raw.map(Math.floor);
  const order=raw.map((n,i)=>({i,r:n-out[i]})).sort((a,b)=>b.r-a.r||a.i-b.i);
  const remainder=total-sum(out);
  for(let k=0;k<remainder;k++)out[order[k].i]++;
  return out;
}
export function compare(groups: Group[],retained:number){
  if(groups.length<2 || groups.length>8)return {error:"Use two to eight groups covering the same period."} as const;
  const rows=groups.map(g=>({name:g.name.trim(),eligible:amount(g.eligible),started:amount(g.started),funding:amount(g.funding)}));
  if(!Number.isInteger(retained)||retained<0||retained>100)return {error:"Choose a share between 0% and 100%."} as const;
  const names=new Set<string>();
  for(const [index,g] of rows.entries()){
    if(!g.name||names.has(g.name.toLowerCase()))return {error:"Give each group its own short, nonidentifying label."} as const;
    names.add(g.name.toLowerCase());
    if([g.eligible,g.started,g.funding].some(n=>!Number.isSafeInteger(n)||n<0||n>1e12))
      return {error:"Check row "+(index+1)+". Enter whole counts and dollars from zero through one trillion. Leave unknown values out of the comparison."} as const;
    if(!g.eligible)return {error:g.name+" needs a positive denominator. A rate cannot be computed for an empty group."} as const;
    if(g.started>g.eligible)return {error:g.name+" has more starts than people in the cohort. Check the time period and remove duplicate starts."} as const;
  }
  const budget=sum(rows.map(g=>g.funding)),started=sum(rows.map(g=>g.started)),eligible=sum(rows.map(g=>g.eligible)),waiting=eligible-started;
  if(!budget)return {error:"Enter a positive total budget to compare allocations."} as const;
  if(!started)return {error:"No group recorded a start. A formula based on starts cannot distribute the budget. Verify coverage and consider another measure."} as const;
  const byStarts=allocate(budget,rows.map(g=>g.started/started));
  const alternative=waiting===0?null:allocate(budget,rows.map(g=>(retained/100)*(g.funding/budget)+(1-retained/100)*((g.eligible-g.started)/waiting)));
  const result=rows.map((g,i)=>({...g,rate:g.started/g.eligible*100,without:g.eligible-g.started,proposed:byStarts[i],delta:byStarts[i]-g.funding,alternative:alternative?.[i]??null}));
  const high=Math.max(...result.map(g=>g.rate)),low=Math.min(...result.map(g=>g.rate));
  const affected=result.filter(g=>g.delta<0&&g.rate<started/eligible*100);
  const findings=[
    started.toLocaleString("en-US")+" of "+eligible.toLocaleString("en-US")+" people had a recorded start within 30 days ("+pct(started/eligible*100)+"%). "+waiting.toLocaleString("en-US")+" had no recorded start in that window.",
    "The difference between the highest and lowest start rates is "+pct(high-low)+" percentage points.",
    ...affected.map(g=>g.name+" has a below-average start rate of "+pct(g.rate)+"% and would lose "+money(-g.delta)+" under the proposed formula. Investigate barriers before shifting funds."),
    ...(!affected.length?["No group with a below-average rate loses funds in this comparison. Check for differences within each group and missing records."]:[]),
    ...(!alternative?["All recorded cases started within 30 days. There is no remaining pool of late or missing starts to weight the alternative."]:[]),
    "These are funding estimates. The data cannot establish why a start was delayed or predict the effect on future services."
  ];
  return {rows:result,budget,started,eligible,waiting,gap:high-low,findings};
}
