import Link from "next/link";
import { redirect } from "next/navigation";
import { currentOwner } from "@/lib/auth";
import { databaseConfigured, sql } from "@/lib/db";
import { updateIdea, publishUpdate, removeUpdate, deleteIdea } from "./actions";
export const dynamic="force-dynamic";
export const metadata={title:"Inside DSD ideas"};
export default async function InsideDsdManagement({searchParams}:{searchParams:Promise<{message?:string}>}) {
  if(!await currentOwner()) redirect("/manage/login");
  if(!databaseConfigured()) return <div className="shell"><h1>Inside DSD ideas</h1><p>The review space is temporarily unavailable.</p></div>;
  const db=sql(); const [ideas,updates]=await Promise.all([db`select id,idea,status,created_at from inside_dsd_ideas order by created_at desc limit 200`,db`select id,title,summary,published_at from inside_dsd_updates order by published_at desc limit 100`]);
  const {message}=await searchParams;
  return <div className="shell workplace-page"><p><Link href="/manage">Manage resources</Link> / Inside DSD</p><h1>Inside DSD ideas</h1><p>Ideas are private to signed-in site owners. Review them with care and leave identifying details out of public updates.</p>{message?<p role="status">{message}</p>:null}
  <section><h2>Ideas to review</h2>{ideas.length===0?<p>No ideas have been submitted yet.</p>:ideas.map(idea=><article className="inside-card" key={idea.id} style={{marginBlock:"1rem",padding:"1rem",border:"1px solid #b5c9a6"}}><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{idea.idea}</p><p>Received {new Date(idea.created_at).toLocaleDateString("en-US",{timeZone:"America/Chicago"})}</p><form action={updateIdea}><input type="hidden" name="id" value={idea.id}/><label>Review status <select name="status" defaultValue={idea.status}><option value="new">New</option><option value="reviewed">Reviewed</option><option value="in_progress">In progress</option><option value="closed">Closed</option></select></label> <button className="button secondary">Save status</button></form><form action={deleteIdea}><input type="hidden" name="id" value={idea.id}/><button className="button secondary">Delete idea</button></form></article>)}</section>
  <section><h2>Publish a follow-up</h2><p>Write a general, de-identified update. Do not copy a submission or include names or details that could identify someone. This will appear publicly.</p><form action={publishUpdate}><label htmlFor="update-title">Title</label><input id="update-title" name="title" required minLength={3} maxLength={120}/><label htmlFor="update-summary">What we heard and what happens next</label><textarea id="update-summary" name="summary" required minLength={10} maxLength={2000} rows={5}/><button className="button">Publish update</button></form></section>
  <section><h2>Published updates</h2>{updates.length===0?<p>No updates have been published yet.</p>:updates.map(update=><article key={update.id}><h3>{update.title}</h3><p style={{whiteSpace:"pre-wrap"}}>{update.summary}</p><form action={removeUpdate}><input type="hidden" name="id" value={update.id}/><button className="button secondary">Remove public update</button></form></article>)}</section></div>;
}
