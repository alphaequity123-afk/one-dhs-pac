"use client";

import { ResourceDownloads } from "./resource-downloads";
import {usePathname} from "next/navigation";
import { useState, useEffect } from "react";

/**
 * Printed pages (owner, 2026-12-01): folded sections open while the page prints, and close again after.
 * It adds nothing to the page on screen; the owner asked for text and headings only, with no new controls.
 */
export function PageCopy() {
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const before = () => { opened = [...document.querySelectorAll<HTMLDetailsElement>("main details:not([open])")]; opened.forEach(d => { d.open = true; }); };
    const after = () => { opened.forEach(d => { d.open = false; }); opened = []; };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => { window.removeEventListener("beforeprint", before); window.removeEventListener("afterprint", after); };
  }, []);
  const path=usePathname();
  const [link,setLink]=useState("");
  useEffect(()=>{
    const refresh=()=>{
      const u=new URL(location.href);
      if(!path||/^\/(?:$|ask|manage|owner|consultant|account|login|auth|admin|journal|private|settings|profile|logout|work\/equity-data)(?:\/|$)/i.test(path)||document.querySelector("main .downloads:not([data-default] .downloads)")){setLink("");return}
      const safe=new URL(path,u.origin);
      for (const k of ["program","item","source","view","course","lesson","topic","area","example","case","id","decision","version","full","chapter","family","collection","part","watch","section","style","step","group","county"]) {
        const v=u.searchParams.get(k);if(v&&/^[a-z0-9_-]{1,120}$/i.test(v))safe.searchParams.set(k,v)
      }
      if(/^#[a-z0-9_-]{1,120}$/i.test(u.hash))safe.hash=u.hash;
      setLink(safe.pathname+safe.search+safe.hash)
    };
    refresh();window.addEventListener("hashchange",refresh);
    const observer=new MutationObserver(refresh);observer.observe(document.querySelector("main")||document.body,{childList:true,subtree:true});
    return ()=>{observer.disconnect();window.removeEventListener("hashchange",refresh)}
  },[path]);
  return link?<details key={link} className="shell downloads-menu" data-default=""><summary>Download or share this page</summary><ResourceDownloads slug="page" title="this page" noun="page" share={link} download={"/api/downloads/page?path="+encodeURIComponent(link)}/></details>:null;
}
