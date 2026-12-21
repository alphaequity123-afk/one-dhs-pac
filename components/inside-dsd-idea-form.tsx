"use client";
import { useState, type FormEvent } from "react";
export function InsideDsdIdeaForm({ available }: { available: boolean }) {
  const [idea,setIdea]=useState(""); const [message,setMessage]=useState(""); const [busy,setBusy]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>) { event.preventDefault(); setBusy(true); setMessage("");
    try { const response=await fetch("/api/inside-dsd/ideas",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idea})}); const data=await response.json();
      if(!response.ok) { setMessage(data.error || "Your idea could not be saved. Please try again."); return; }
      setIdea(""); setMessage("Thank you for sharing your idea. The site owner will review it.");
    } catch { setMessage("Your idea could not be saved. Please check your connection and try again."); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="inside-idea-form"><label htmlFor="inside-idea">Your idea</label><textarea id="inside-idea" value={idea} onChange={e=>setIdea(e.target.value)} minLength={10} maxLength={3000} rows={5} required aria-describedby="inside-privacy"/><p id="inside-privacy">The site owner will read your idea. Please leave out names, contact details, confidential information and anything that could identify you or someone else.</p><button className="button" disabled={busy || !available}>{busy?"Sending…":"Share your idea"}</button>{!available ? <p>You can read the stories here. Sending an idea is unavailable in this preview.</p> : null}<p role="status" aria-live="polite">{message}</p></form>;
}
