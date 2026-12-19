"use client";
import {useState,useEffect} from "react";
import { assessment, story, briefs, measures } from "@/lib/guided/entry";
import {matchWork} from "@/lib/guided/match";
import {tasks, steps, pathFor, toolkit, type Step} from "@/lib/guided/catalog";

export function Resume(){
  const [links,setLinks]=useState<{name:string,url:string}[]>([]);
  useEffect(()=>{
    try{
      const found=Object.entries(tasks).flatMap(([id,t])=>{
        const record=JSON.parse(sessionStorage.getItem("dsd:work:1:"+id) || "null");
        if (!record || !Object.hasOwn(steps,record.stage)) return [];
        return [{name:t.title+" · "+steps[record.stage as Step],url:pathFor(id,record.stage,record.leader===true),at:record.at}];
      });
      setLinks(found.sort((a,b)=>b.at-a.at));
    }catch{/* Session storage is optional. */}
  },[]);
  if(!links.length)return null;
  return <div className="gd-resume"><strong>Continue in this tab</strong> <a href={links[0].url}>{links[0].name}</a>
    {links.length>1&&<details><summary>Other drafts</summary>{links.slice(1).map(l=><p key={l.url}><a href={l.url}>{l.name}</a></p>)}</details>}</div>
}

export function Finder(){
  const [query,setQuery]=useState("");
  const [searched,setSearched]=useState(false);
  const match=matchWork(query);
  const resource = /\b(denise|aunt jo)\b/i.test(query)?["Meet Denise and Aunt Jo",story]
    : /\b(community stor(y|ies)|cultur(al|e) briefs?|minnesota communities)\b/i.test(query)?["Explore community stories",briefs]
    : /\b(confirm|book(ing)?|appointment|assessment|keyboard)\b/i.test(query) && !match?["Help confirm an assessment",assessment]
    : /\b(metrics?|measures?|measurement)\b/i.test(query) && !match?["Find data and measures",measures]:null;
  const policy=/\b(equity (policy|scan|analysis)|tool ?kit)\b/i.test(query);
  return <section className="gd-finder" id="tasks" aria-labelledby="gd-find">
    <div><h2 id="gd-find">What are you working on?</h2>
      <p id="gd-privacy">Leave out names and private details. <a href="/ask">Ask a question</a></p></div>
    <div><form role="search" onSubmit={e=>{e.preventDefault();setSearched(true)}}>
      <input type="search" aria-label="Describe your task" aria-describedby="gd-privacy" autoComplete="off" maxLength={300}
        placeholder="Try “write a notice”" value={query} onChange={e=>{setQuery(e.target.value);setSearched(false)}}/>
      <button type="submit" className="gd-btn">Find tools</button>
    </form>
    <div role="status" aria-live="polite">
      {searched&&<div className="gd-results">
        {resource?<a className="gd-result" href={resource[1]}>{resource[0]}</a>:match?<><a className="gd-result" href={pathFor(match.task,match.step)}>{steps[match.step]} · {tasks[match.task].title}</a>
        <div className="gd-links">{(["practice","plan","act","learn"] as const).filter(s=>s!==match.step).map(s=><a href={pathFor(match.task,s)} key={s}>{s==="act"?"Create a draft":s==="practice"?"Try an example":steps[s]}</a>)}</div></>:
        policy?<a href={toolkit}>Open the Equity Analysis Toolkit</a>:<>{query.trim()&&<p>Try a task below or <a href="/ask">ask in your own words</a>.</p>}<a href="/pathways/act">Browse all work tools</a> · <a href="/library">Search the Library</a></>}
      </div>}
    </div></div>
  </section>
}
