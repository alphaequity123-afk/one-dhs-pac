"use client";
import { useState, type FormEvent } from "react";
import { fitText, whereThisFits } from "@/lib/program/where-this-fits";
export function InsideDsdIdeaForm({ available }: { available: boolean }) {
  const [idea,setIdea]=useState(""); const [message,setMessage]=useState(""); const [busy,setBusy]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>) { event.preventDefault(); setBusy(true); setMessage("");
    try { const response=await fetch("/api/inside-dsd/ideas",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idea})}); const data=await response.json();
      if(!response.ok) { setMessage(data.error || "Your idea could not be saved. Please try again."); return; }
      setIdea(""); setMessage(`Thank you for sharing your idea. It has been received for review. Where this fits: ${fitText(whereThisFits("shared-win"))}`);
    } catch { setMessage("Your idea could not be saved. Please check your connection and try again."); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="inside-idea-form"><label htmlFor="inside-idea">Your idea</label><textarea id="inside-idea" value={idea} onChange={e=>setIdea(e.target.value)} minLength={10} maxLength={3000} rows={5} required aria-describedby="inside-privacy"/><p id="inside-privacy">A name or contact information is not requested. Please leave out names, identifying details and confidential information. Ideas are reviewed by the site owner; avoid including anything you would not want them to read. Network and hosting systems may keep technical logs, so anonymity cannot be guaranteed.</p><button className="button" disabled={busy || !available}>{busy?"Sending…":"Share your idea"}</button>{!available ? <p>Idea sharing is unavailable in this preview.</p> : null}<p role="status" aria-live="polite">{message}</p></form>;
}
