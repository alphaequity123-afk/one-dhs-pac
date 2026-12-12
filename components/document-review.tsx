"use client";
import { useState } from "react";
import { tracks, rubric, type Track } from "@/lib/document-review/review";
import { places, groups, measures, ltssEvidence, type Measure } from "@/lib/document-review/ltss";
import "./document-review.css";

export default function ReviewWorkspace() {
  const [track, setTrack] = useState<Track>("scan");
  const [text, setText] = useState("");
  const [focus, setFocus] = useState("");
  const [include, setInclude] = useState(false);
  const [place, setPlace] = useState("27");
  const [group, setGroup] = useState("all");
  const [measure, setMeasure] = useState<Measure>("services");
  const [report, setReport] = useState("");
  const [pending, setPending] = useState("");
  const [message, setMessage] = useState("");
  const [guided, setGuided] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const evidence = include ? ltssEvidence(place, group, measure) : undefined;
  const instrument = rubric(track);
  async function upload(file?: File) {
    if (!file) return;
    setPending("Reading document…"); setMessage("");
    try {
      const form = new FormData(); form.append("file", file);
      const response = await fetch("/api/ask-attachment", { method: "POST", body: form });
      const body = await response.json();
      if (!response.ok || !body.source?.text) throw Error(body.error || "The file could not be read.");
      const next = [text, body.source.title + "\n" + body.source.text].filter(Boolean).join("\n\n");
      if (next.length > 60000) throw Error("This file exceeds the review limit. Paste the sections you want to analyze.");
      setText(next); setMessage(body.note || "Document added. You can check or correct the extracted text.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Try again or paste the document."); }
    finally { setPending(""); }
  }
  async function draft() {
    setMessage(""); setPending("Reviewing the document and checking source passages…");
    try {
      const response = await fetch("/api/document-review", {method:"POST", headers:{"content-type":"application/json"},body:JSON.stringify({track,text,focus,selection:include ? {place,group,measure} : null})});
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.report) throw Error(body.error || "Drafting was interrupted. Your material is still here.");
      setReport(body.report); setMessage("Draft ready for your review.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Try again or use the guided questions."); }
    finally { setPending(""); }
  }
  function assemble() {
    setReport([tracks[track] + " — staff working draft",instrument.basis,focus,...instrument.questions.map(q => q.prompt + "\n" + (notes[track + q.id]?.trim() || "Evidence or review still needed.")),evidence?.title,evidence?.text].filter(Boolean).join("\n\n"));
    setMessage("Guided draft ready for your review.");
  }
  function download() {
    const url = URL.createObjectURL(new Blob([report],{type:"text/plain;charset=utf-8"}));
    const a=document.createElement("a"); a.href=url; a.download="One-DSD-working-analysis.txt"; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <section className="document-review" aria-label="Document review workspace">
    <fieldset disabled={!!pending}><legend>Prepare the review</legend>
      <label>Analysis<select aria-label="Analysis" value={track} onChange={e=>setTrack(e.target.value as Track)}>{Object.entries(tracks).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <p>{instrument.basis}</p>
      <label>Decision or question <span>(optional)</span><input value={focus} maxLength={1200} onChange={e=>setFocus(e.target.value)}/></label>
      <label>Add a public or de-identified document<input type="file" accept=".docx,.pdf,.txt,.md" onChange={e=>{const f=e.target.files?.[0];e.target.value="";void upload(f);}} /></label>
      <label>Material to analyze<textarea rows={7} maxLength={60000} value={text} onChange={e=>setText(e.target.value)}/></label>
      <p>Leave out names, client records and case numbers. Automatic drafting sends this material to the configured writing service.</p>
      <label><input type="checkbox" checked={include} onChange={e=>setInclude(e.target.checked)} /> Include Minnesota long-term services and supports data</label>
      {include && <><label>Geography<select aria-label="Geography" value={place} onChange={e=>setPlace(e.target.value)}>{places.map(p=><option key={p.fips} value={p.fips}>{p.name}</option>)}</select></label>
      <label>Population group<select aria-label="Population group" value={group} onChange={e=>setGroup(e.target.value)}>{groups.map(g=><option key={g.id} value={g.id}>{g.label}</option>)}</select></label>
      <label>Measure<select aria-label="Measure" value={measure} onChange={e=>setMeasure(e.target.value as Measure)}>{Object.entries(measures).map(([id,l])=><option key={id} value={id}>{l}</option>)}</select></label>
      <details open><summary>Selected evidence and reporting period</summary><p className="review-evidence">{evidence?.text}</p></details></>}
      <button type="button" disabled={text.trim().length<20} onClick={draft}>Analyze this document</button>
      <button type="button" aria-expanded={guided} onClick={()=>setGuided(!guided)}>Guide me through the questions</button>
      {guided && <section><h2>{tracks[track]} questions</h2>{instrument.questions.map(q=><label key={q.id}>{q.prompt}<textarea rows={2} value={notes[track + q.id] || ""} onChange={e=>setNotes({...notes,[track + q.id]:e.target.value})}/></label>)}<button type="button" onClick={assemble}>Prepare guided draft</button></section>}
    </fieldset>
    <p role="status">{pending || message}</p>
    {report && <><label>Editable review draft<textarea rows={18} value={report} onChange={e=>setReport(e.target.value)}/></label><button type="button" onClick={download}>Download working draft</button></>}
  </section>;
}
