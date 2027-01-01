"use client";
import { useState, type FormEvent } from "react";
import { fitText, whereThisFits } from "@/lib/program/where-this-fits";
export function InsideDsdIdeaForm({ available }: { available: boolean }) {
  const [idea,setIdea]=useState(""); const [message,setMessage]=useState(""); const [busy,setBusy]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>) { event.preventDefault(); if (!available) return; setBusy(true); setMessage("");
    try { const response=await fetch("/api/inside-dsd/ideas",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idea})}); const data=await response.json();
      if(!response.ok) { setMessage(data.error || "Your idea could not be saved. Please try again."); return; }
      setIdea(""); setMessage(`Thank you for sharing your idea. It has been received for review. Where this fits: ${fitText(whereThisFits("shared-win"))}`);
    } catch { setMessage("Your idea could not be saved. Please check your connection and try again."); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="inside-idea-form" autoComplete="off" data-private=""><label htmlFor="inside-idea">Your idea</label><textarea id="inside-idea" value={idea} onChange={e=>setIdea(e.target.value)} minLength={10} maxLength={3000} rows={5} required aria-describedby="inside-privacy"/><p id="inside-privacy">{available ? "The site owner reviews ideas. Please leave out names and personal details. The site may keep a record of your visit, so anonymity cannot be guaranteed." : "Sharing is unavailable right now. You can still write here and copy your idea before you leave. Leave out names and private details."}</p>{available ? <button className="button" disabled={busy}>{busy?"Sending…":"Send for review"}</button> : <a href="/one-dsd/amplify/inside-item">Prepare an invitation or update</a>}<p role="status" aria-live="polite">{message}</p></form>;
}
