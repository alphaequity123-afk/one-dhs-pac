"use client";
import { useId, useState } from "react";
import { usePathname } from "next/navigation";
import { FEEDBACK_CATEGORIES, feedbackTarget, type FeedbackCategory } from "@/lib/quality/model";

const FAILED='Feedback could not be sent. Please try again.';

export function QualityFeedback() {
  const path=usePathname();return <FeedbackForm key={path} path={path}/>;
}
function FeedbackForm({path}:{path:string}) {
  const id=useId();const [category,setCategory]=useState<FeedbackCategory>('helpful');const [status,setStatus]=useState('');const [busy,setBusy]=useState(false);const [sentPath,setSentPath]=useState('');
  const context=path==='/ask'?'ask':path.startsWith('/r/')?'resource':'page';const target=context==='ask'?'ask':context==='resource'?path.slice(3):path;
  if(!feedbackTarget(context,target))return null;
  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();if(busy || sentPath===path)return;setBusy(true);setStatus('Sending feedback…');
    try {
      const response=await fetch('/api/quality/feedback',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({context,target,category})});
      if(!response.ok){
        // An error page that is not JSON (from a proxy, for example) must not surface as a parser message.
        const data=await response.json().catch(()=>null) as {error?:unknown}|null;
        setStatus(typeof data?.error==='string'&&data.error.trim()?data.error:FAILED);return;
      }
      setSentPath(path);setStatus('Thank you. Your feedback will help prioritize improvements.');
    }catch{setStatus(FAILED);}
    finally{setBusy(false);}
  }
  return <aside className="shell" aria-label="Improve this application" style={{paddingTop:0,paddingBottom:'1.5rem'}}>
    <details><summary>Help improve {context==='ask'?'Ask':'this page'}</summary>
      <form onSubmit={submit} style={{maxWidth:'42rem',paddingTop:'.8rem'}}>
        <fieldset disabled={busy || sentPath===path}><legend>How did it work for you?</legend>
          {(Object.entries(FEEDBACK_CATEGORIES) as Array<[FeedbackCategory,string]>).map(([value,label])=><label key={value} htmlFor={`${id}-${value}`} style={{display:'block',margin:'.65rem 0'}}><input id={`${id}-${value}`} type="radio" name={id} value={value} checked={category===value} onChange={()=>setCategory(value)} /> {label}</label>)}
        </fieldset>
        <p className="meta">Sends only the selected category and page reference. Your questions, answers, attachments and name are not included.</p>
        <button className="button secondary" type="submit" disabled={busy || sentPath===path}>{sentPath===path?'Feedback sent':'Send feedback'}</button>
        <p role="status" aria-live="polite">{status}</p>
      </form>
    </details>
  </aside>;
}
