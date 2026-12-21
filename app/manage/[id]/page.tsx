import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentOwner } from "@/lib/auth";
import { databaseConfigured } from "@/lib/db";
import { dependents, getResourceById, outcomeAreas, recentEvents } from "@/lib/kb/resources";
import { kindLabel } from "@/lib/labels";
import { Unavailable } from "@/components/unavailable";
import { saveEdit, setStatus } from "../actions";

export const metadata = { title: "Edit resource" };
export const dynamic = "force-dynamic";

const DONE: Record<string, string> = {
  edit: "Your changes are saved. Search and Ask use the new wording for published resources.",
  "edit-pending": "Your changes are saved. Ask can find the new wording now. It may take a little longer for related searches to pick it up.",
  publish: "The resource is published and available in search and Ask.",
  unpublish: "The resource is unpublished. It no longer appears in search or Ask.",
  archive: "The resource is archived and no longer appears in search or Ask. You can restore it at any time.",
  restore: "The resource is restored. You can publish it when it’s ready.",
};

function StatusButton({ id, action, label, kind = "secondary" }: { id: string; action: string; label: string; kind?: string }) {
  return <form action={setStatus} className="inline" style={{ marginRight: ".5rem" }}>
    <input type="hidden" name="id" value={id} /><input type="hidden" name="action" value={action} />
    <button className={`button ${kind}`} type="submit">{label}</button>
  </form>;
}

export default async function ManageResourcePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string; changed?: string; error?: string }> }) {
  if (!(await currentOwner())) redirect("/manage/login");
  if (!databaseConfigured()) return <Unavailable what="Resource management" />;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const resource = await getResourceById(id);
  if (!resource) notFound();
  const [{ done, changed, error }, areas, uses, events] = await Promise.all([searchParams, outcomeAreas(), dependents(id), recentEvents(id)]);
  return <div className="shell">
    <p className="crumbs"><Link href="/manage">Manage</Link>{resource.parent_id ? <> › <Link href={`/manage/${resource.parent_id}`}>{resource.parent_title}</Link></> : null}</p>
    <h1>{resource.title}</h1>
    <div><span className="pill">{kindLabel(resource.kind)}</span><span className={`pill status-${resource.status}`}>{resource.status[0].toUpperCase() + resource.status.slice(1)}</span>
      {resource.status === "published" ? <Link href={`/r/${resource.slug}`}>View page</Link> : null}</div>
    {done && DONE[done] ? <p className="notice" role="status">{DONE[done]}{changed && Number(changed) > 1 ? ` ${changed} resources changed, including its parts.` : ""}</p> : null}
    {error ? <p className="error" role="alert">{error}</p> : null}

    <h2>Status</h2>
    {uses.length ? <div className="notice"><strong>{uses.length} published {uses.length === 1 ? "resource depends" : "resources depend"} on this resource.</strong> Unpublishing or archiving it also removes its published parts from public access. Other resources remain available, but people cannot open this resource while it is unpublished or archived.
      <ul>{uses.slice(0, 8).map(u => <li key={u.slug + u.relation}><Link href={`/r/${u.slug}`}>{u.title}</Link> ({u.relation})</li>)}</ul>{uses.length > 8 ? <p>and {uses.length - 8} more.</p> : null}</div> : null}
    <div className="status-actions">
      {resource.status === "draft" || resource.status === "unpublished" ? <StatusButton id={id} action="publish" label="Publish" kind="" /> : null}
      {resource.status === "published" ? <StatusButton id={id} action="unpublish" label="Unpublish" /> : null}
      {resource.status !== "archived" ? <StatusButton id={id} action="archive" label="Archive" kind="danger" /> : <StatusButton id={id} action="restore" label="Restore" />}
    </div>

    <h2>Edit</h2>
    <form action={saveEdit} style={{ maxWidth: "52rem" }}>
      <input type="hidden" name="id" value={id} />
      <label htmlFor="title">Title</label><input id="title" name="title" type="text" defaultValue={resource.title} required />
      <label htmlFor="summary">Summary</label><textarea id="summary" name="summary" defaultValue={resource.summary} />
      <label htmlFor="body">Text</label><textarea id="body" name="body" defaultValue={resource.body} style={{ minHeight: "20rem" }} />
      <label htmlFor="tier">Level</label>
      <select id="tier" name="tier" defaultValue={resource.tier ?? ""}><option value="">None</option><option value="foundational">Foundational</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option><option value="reference">Reference</option></select>
      <label htmlFor="outcome">Outcome area</label>
      <select id="outcome" name="outcome" defaultValue={resource.outcome_area_id ?? ""}><option value="">None</option>{areas.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}</select>
      <label htmlFor="source_url">Original source link</label><input id="source_url" name="source_url" type="url" defaultValue={resource.source_url ?? ""} />
      <label htmlFor="note">What changed (kept in the history)</label><input id="note" name="note" type="text" />
      <p><button className="button" type="submit">Save changes</button></p>
    </form>

    <h2>History</h2>
    {events.length ? <ul className="list">{events.map((e, i) => <li key={i}>{e.created_at.toISOString().slice(0, 16).replace("T", " ")} · {e.action}{e.actor ? ` by ${e.actor}` : ""}{e.note ? `: ${e.note}` : ""}</li>)}</ul> : <p className="meta">No edits have been recorded since this resource was added.</p>}
  </div>;
}
