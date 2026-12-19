"use client";
import { useEffect, useState } from "react";

const collection=[
  ["Your work","Find practical tools for your role.","/work","plan"],
  ["Across DHS","Explore administrations and offices.","/across-dhs","board"],
  ["Learn","Choose a course or learning pathway.","/learn","learn"],
  ["Begin with equity","See how five values guide decisions.","/start","conversation"]
] as const;
const storageKey="dsd-essentials-saved-v1";
function readSaved():string[]{
  const list:unknown=JSON.parse(localStorage.getItem(storageKey)||"[]");
  return Array.isArray(list)?list.filter((item):item is string=>typeof item==="string"):[];
}
export function HomeResources(){
  const [saved,setSaved]=useState<string[]>([]);
  const [onlySaved,filter]=useState(false);
  const [status,announce]=useState("");
  useEffect(()=>{
    const refresh=()=>{try{setSaved(readSaved())}catch{/* Bookmarks can still be used in memory. */}};
    refresh();
    window.addEventListener("storage",refresh);
    return ()=>window.removeEventListener("storage",refresh);
  },[]);
  function toggle(url:string,title:string){
    const remove=saved.includes(url);
    const updated=remove?saved.filter(item=>item!==url):[...saved,url];
    setSaved(updated);
    let message=remove?title+" removed from saved resources.":title+" saved.";
    try{localStorage.setItem(storageKey,JSON.stringify(updated))}
    catch{message+=" This change lasts until you leave this page."}
    announce(message);
  }
  const items=collection.filter(([, ,url])=>saved.includes(url));
  return <section className="dsd-explore" aria-labelledby="dsd-more">
    <div className="dsd-explore-head">
      <h2 id="dsd-more">Explore One DSD</h2>
      <button type="button" aria-pressed={onlySaved} onClick={()=>filter(!onlySaved)}>{onlySaved?"Show all":"Saved ("+items.length+")"}</button>
    </div>
    <div className="dsd-shelves">{(onlySaved?items:collection).map(([title,body,url,image])=>
      <article key={url}>
        <img alt="" width="400" height="216" loading="lazy" src={"/essentials/"+image+"-small.avif"}/>
        <div><h3><a href={url}>{title}</a></h3><p>{body}</p>
        <button type="button" aria-pressed={saved.includes(url)} aria-label={"Save "+title} onClick={()=>toggle(url,title)}>{saved.includes(url)?"Saved":"Save"}</button></div>
      </article>)}</div>
    {onlySaved&&!items.length&&<p>Choose Show all, then Save on any of these four resources to keep it here in this browser.</p>}
    <p className="dsd-bookmark-status" role="status">{status}</p>
  </section>;
}
