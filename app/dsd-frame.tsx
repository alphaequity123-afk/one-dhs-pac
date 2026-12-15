"use client";
import { usePathname } from "next/navigation";
import { createElement, useRef } from "react";
import Script from "next/script";
import { LearningReturn } from "@/components/learning-return";
import { Suspense } from "react";
import "@/lib/ask/screen-context";

const main = [
  ["Home", "/"], ["Your work", "/work"], ["Across DHS", "/across-dhs"], ["Learn", "/learn"],
  ["Leadership", "/learn/leadership"], ["Workplace", "/one-dsd/workplace"],
  ["Communities", "/minnesota-communities"], ["Topics A–Z", "/topics"],
];
const other = [
  ["Begin with equity", "/start"], ["Disability services in practice", "/practice/disability"],
  ["Compare a decision with your team", "/learn/leadership/shared-decision-review"],
  ["Prepare for a conversation", "/culture-navigator"], ["Draft a notice, agenda or discussion plan", "/work-packets"],
  ["Find a course", "/learn?browse=all"], ["Equity Analysis Toolkit", "/learn/equity-toolkit"],
  ["Culture Calendar", "/calendar"], ["Review a document", "/document-review"],
  ["Program integrity", "/program-integrity"], ["Library", "/library"], ["Help using this site", "/user-guide"],
  ["Support", "/support"], ["All sections", "/site-map"]
];
export function DivisionHeader({owner}:{owner:boolean}){
 const path=usePathname();
 const menu=useRef<HTMLDialogElement>(null);
 const current=main.filter(([,p])=>path===p||path.startsWith(p+"/")).at(-1)?.[1];
 const nav=(items:string[][])=>items.map(([label,url])=><a key={url} href={url} aria-current={url===path?"page":url===current?"true":undefined}>{label}</a>);
 return <>
 <header className="fp-mast">
 <a href="#main" className="fp-skip">Skip to main content</a>
 <div className="fp-row">
 <a href="/" className="fp-brand" aria-label="One DSD People, Access and Culture home">
 <img src="/essentials/logo.webp" width="340" height="72" alt="Minnesota Department of Human Services"/>
 <span><strong>One DSD</strong>People, Access and Culture</span></a>
 <div className="fp-tools"><a href="/audio-library">Watch and listen</a><a href="/ask">Ask</a>
 <a href="/library#library-search" aria-label="Search One DSD">Search</a>
 <button type="button" aria-haspopup="dialog" onClick={()=>menu.current?.showModal()}>Menu</button></div>
 </div>
 <nav className="fp-nav" aria-label="Main navigation">{nav(main)}</nav>
 <dialog ref={menu} aria-labelledby="fp-menu-title">
 <form method="dialog"><h2 id="fp-menu-title">One DSD</h2><button>Close</button></form>
 <nav aria-label="All sections">{nav([...main,...other])}{owner&&<a href="/manage">Manage</a>}</nav>
 </dialog>
 </header>
 <Suspense fallback={null}><LearningReturn /></Suspense>
 </>;
}

export function RelatedPractice(){
 const path=usePathname();
 return <>
 {createElement("dsd-practice",{path,key:path,id:"practice-at-work"})}
 <Script src="/essentials/practice.js" strategy="afterInteractive" />
 </>;
}