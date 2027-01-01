"use client";
import views from "@/data/program/live-views.json";
import {useState} from "react";
import s from "./evidence.module.css";
const available:Record<string,{src:string;name:string}[]>=views;
export default function DashboardView({id,title,url,selected}:{id:string;title:string;url:string;selected:boolean}){
 const [open,setOpen]=useState(selected),[active,setActive]=useState(0);
 const options=available[id];
 if(!options?.length)return null;
 const view=options[active]||options[0];
 return <details className={s.live} open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>View the publisher’s dashboard here</summary>
  {open&&<>
   {options.length>1&&<label>Choose a view <select value={active} onChange={e=>setActive(Number(e.target.value))}>{options.map((v,i)=><option key={v.src} value={i}>{v.name}</option>)}</select></label>}
   <p data-ask-evidence={title+" · "+view.name}>This view comes from the publisher. Check the reporting period in the chart. If the chart does not load, <a href={url}>open the original source</a>.</p>
   <a href={"#below-"+id}>Skip the chart</a>
   <iframe key={view.src} title={title+" · "+view.name} src={view.src} allowFullScreen referrerPolicy="no-referrer"/>
   <p id={"below-"+id} tabIndex={-1}><a href={view.src}>Open chart at full size ↗</a></p>
  </>}
 </details>
}
