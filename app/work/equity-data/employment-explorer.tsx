"use client";
import {useEffect, useState} from "react";
import index from "@/data/program/employment-index.json";
import s from "./employment-explorer.module.css";

type Group = "County" | "Provider";
type Cell = string | number;
type Entry = [Cell[], Cell[] | null];
type Series = Record<string, Entry>;
type Chunk = Record<string, Series>;
type Kind = "count" | "percent" | "dollars";
const places = {County:"County or Tribal agency", Provider:"Service provider"};
const programLabels = index.programs.map(p=>p==="MaEpd Program"?"MA-EPD":p);
const ageLabels = index.ages.map(a=>a==="All Ages"?"All ages (16–64)":a.replace("-","–").replace(" yrs.",""));
const years = index.years;
const percent = new Intl.NumberFormat("en-US",{style:"percent",minimumFractionDigits:1,maximumFractionDigits:1});
const dollars = new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0});
const count = new Intl.NumberFormat("en-US");
const fmt = (v:Cell | undefined, kind:Kind="count") => {
  if(v===undefined) return "—";
  if(typeof v!=="number") return v==="Not Available"?"N/A":v;
  return (kind==="percent"?percent:kind==="dollars"?dollars:count).format(v);
};
const annual = (data:Series, program:number, age:number) =>
  years.map((_,i)=>data[(program*index.ages.length+age)*years.length+i]);
const sections: {title:string; rows:[string,number,Kind][]}[]=[
  {title:"Earnings · shares of the selected population",rows:[
    ["People in the group",0,"count"],["With earned income",1,"count"],["Share with earnings",2,"percent"],
    ["No earned income",7,"count"],["Share without earnings",8,"percent"],
    ["$1–$599 per month",5,"count"],["Share earning $1–$599",6,"percent"],
    ["$600 or more per month",3,"count"],["Share earning $600+",4,"percent"]
  ]},
  {title:"Employer type · shares of people with earnings",rows:[
    ["Workers in this breakdown",0,"count"],["Competitive employer",1,"count"],["Competitive share",2,"percent"],
    ["Service provider",3,"count"],["Provider share",4,"percent"],
    ["Monthly average · competitive",5,"dollars"],["Monthly average · provider",6,"dollars"]
  ]}
];

function Figures({data,program,age,who}:{data:Series;program:number;age:number;who:string}){
  const values=annual(data,program,age);
  const latest=values[years.length-1];
  const summary=who+" · "+programLabels[program]+" · "+ageLabels[age];
  if(!values.some(Boolean))return <p data-ask-evidence="" className={s.note} role="status">DHS lists no rows for {summary}. Try all ages or all programs.</p>;
  return <>
    <p role="status" className={s.selection} data-ask-evidence="Employment First · Saved figures">{summary}</p>
    {latest?<div className={s.stats}>
      {([["People in FY 2024",fmt(latest[0][0])],["Had earnings",fmt(latest[0][1])],["Share with earnings",fmt(latest[0][2],"percent")]]).map(([label,value])=>
        <div key={label}><strong>{value}</strong><span>{label}</span></div>)}
    </div>:<p data-ask-evidence="" className={s.note}>DHS lists no FY 2024 row for this selection. Earlier years appear below.</p>}
    <div className={s.table} role="region" aria-label="Annual comparison" tabIndex={0}>
      <table data-ask-evidence="">
        <caption>Employment and monthly income by state fiscal year</caption>
        <thead><tr><th scope="col">Measure</th>{years.map(y=><th scope="col" key={y}>FY {y}</th>)}</tr></thead>
        {sections.map(({title,rows},part)=><tbody key={title}>
          <tr><th colSpan={4} className={s.band} scope="rowgroup">{title}</th></tr>
          {rows.map(([label,idx,kind])=><tr key={label}>
            <th scope="row">{label}</th>
            {values.map((pair,i)=>{
              const val=pair?.[part]?.[idx];
              return <td key={years[i]}>
                {kind==="percent" && typeof val==="number" && <span aria-hidden="true" className={s.bar} style={{width:(val*100)+"%"}}/>}
                <span>{fmt(val,kind)}</span>
              </td>
            })}
          </tr>)}
        </tbody>)}
      </table>
    </div>
    <p data-ask-evidence="" className={s.note}>DHS uses &lt;6 for fewer than six people. N/A means DHS marked the value unavailable. A dash means the worksheet has no matching row. Only a published zero appears as 0.</p>
    <p data-ask-evidence="" className={s.note}>Monthly earnings use the months a person worked. Amounts round to the nearest dollar. DHS reports percentages separately, even when some counts are withheld. People can appear in more than one program.</p>
  </>;
}

export function EmploymentExplorer(){
  const [scope,setScope]=useState<Group>("County");
  const [who,setWho]=useState("Statewide");
  const [program,setProgram]=useState(0),[age,setAge]=useState(0);
  const [query,setQuery]=useState("");
  const [chunk,setChunk]=useState<{file:string;rows:Chunk}>();
  const [failure,fail]=useState(""),[attempt,retry]=useState(0);
  const territory=index[scope];
  const names=territory.names.filter(n=>n.toLowerCase().includes(query.toLowerCase().trim()));
  const file=who==="Statewide"?"":(territory.locations as Record<string,string>)[who];
  const data=!file?(index.initial as unknown as Series):chunk?.file===file?chunk.rows[who]:undefined;
  useEffect(()=>{
    if(!file||chunk?.file===file)return;
    const controller=new AbortController();
    fetch("/data/employment-first/"+file,{signal:controller.signal}).then(res=>{
      if(!res.ok) throw Error("Missing employment data");
      return res.json() as Promise<Chunk>;
    }).then(rows=>{
      if(!controller.signal.aborted)setChunk({file,rows});
    }).catch(()=>{if(!controller.signal.aborted)fail(file)});
    return ()=>controller.abort();
  },[file,attempt,chunk?.file]);
  function switchGroup(next:Group){
    setScope(next);setWho(index[next].names[0]);setQuery("");fail("");
  }
  return <section id="explore" tabIndex={-1} className={s.explorer} aria-label="Compare Employment First outcomes">
    <div className={s.controls}>
      <div className={s.line}>
        <div role="group" aria-label="View by" className={s.switcher}>
          {(["County","Provider"] as const).map(g=><button type="button" key={g} aria-pressed={scope===g} onClick={()=>{if(scope!==g)switchGroup(g)}}>{g}</button>)}
        </div>
        <button className={s.reset} type="button" onClick={()=>{switchGroup("County");setProgram(0);setAge(0)}}>Reset filters</button>
      </div>
      <div className={s.fields}>
        {scope==="Provider"&&<label>Find a provider<input type="search" placeholder="Type part of a name" value={query} onChange={e=>{
          const q=e.target.value;setQuery(q);
          const match=territory.names.find(x=>x.toLowerCase().includes(q.toLowerCase().trim()));
          if(match)setWho(match);
        }}/></label>}
        <label className={scope==="County"?s.wide:undefined}>{places[scope]}
          <select value={who} disabled={!names.length} onChange={e=>{setWho(e.target.value);fail("")}}>
            {!names.length&&<option>No matches</option>}
            {names.map(n=><option key={n}>{n}</option>)}
          </select>
        </label>
        <label>Program area<select value={program} onChange={e=>setProgram(Number(e.target.value))}>{programLabels.map((p,i)=><option key={p} value={i}>{p}</option>)}</select></label>
        <label>Age group<select value={age} onChange={e=>setAge(Number(e.target.value))}>{ageLabels.map((a,i)=><option key={a} value={i}>{a}</option>)}</select></label>
      </div>
    </div>
    {!names.length?<p data-ask-evidence="" role="status">No provider matches that name. Clear the search or try fewer letters.</p>:
      data?<Figures data={data} age={age} program={program} who={who}/>:
      failure===file?<p role="alert" data-ask-evidence="">The figures could not load. <button type="button" className={s.reset} onClick={()=>{fail("");retry(n=>n+1)}}>Try again</button> or <a href="#files">open the DHS workbooks</a>.</p>:
      <p data-ask-evidence="" role="status">Loading figures for {who}…</p>}
  </section>;
}

export function WageReports(){
  const [scope,choose]=useState<Group>("County");
  const [q,search]=useState("");
  const matches=index[scope].wages.filter(([name])=>String(name).toLowerCase().includes(q.trim().toLowerCase()));
  return <div className={s.explorer}>
    <p data-ask-evidence="Separate 14(c) subminimum wage reports · August 1, 2023 – June 30, 2024"><strong>{fmt(index[scope].total)} people</strong> appear in the statewide total. Both reports describe the same period. Adding the two totals would count people twice. Monthly earnings alone cannot establish a person’s hourly wage.</p>
    <div className={s.fields}>
      <label>Report<select value={scope} onChange={e=>{choose(e.target.value as Group);search("")}}>
        <option value="County">County and funding category</option><option value="Provider">Provider</option>
      </select></label>
      <label>Find a {scope==="County"?"county or category":"provider"}<input type="search" value={q} onChange={e=>search(e.target.value)} placeholder={scope==="County"?"Try Ramsey":"Try Wacosa"}/></label>
    </div>
    <p role="status" data-ask-evidence={"14(c) subminimum wages · "+scope} className={s.note}>{matches.length} of {index[scope].wages.length} entries · &lt;10 means fewer than ten people.</p>
    {matches.length>0?<div className={s.table+" "+s.wages} role="region" aria-label="Subminimum wage results" tabIndex={0}>
      <table data-ask-evidence={q.trim() ? "" : undefined}><caption>August 1, 2023 – June 30, 2024</caption>
        <thead><tr><th scope="col">{scope==="County"?"County or category":"Provider"}</th><th scope="col">People</th></tr></thead>
        <tbody>{matches.map(([name,value])=><tr key={name}><th scope="row">{name}</th><td>{fmt(value)}</td></tr>)}</tbody>
      </table>
    </div>:<p>No match in this report. Clear the search to see all published entries.</p>}
    <p data-ask-evidence="" className={s.note}>{scope==="County"?"DHS lists private payment, county funding and ICF/DD separately when the county of financial responsibility was unidentified. An omitted county has no published row.":"An asterisk marks a TCW grantee that the report identifies as having relinquished its 14(c) certificate. Names follow the report and may differ from the employment workbook."}</p>
  </div>;
}
