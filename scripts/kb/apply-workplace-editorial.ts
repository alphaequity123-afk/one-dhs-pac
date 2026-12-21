/** Reviewed Workplace backfill; read-only unless --apply is supplied. */
import postgres from "postgres";
import { applyWorkplaceEditorial, workplaceEditorialReview as review } from "../../lib/kb/workplace-editorial.ts";
import { reindexResource, type Embedder } from "../../lib/kb/reindex.ts";
import { chunkResource } from "../../lib/kb/chunk.ts";
async function refreshPassageText(tx: postgres.TransactionSql, resourceId: string) {
  const [r] = await tx<Array<{title:string;summary:string;body:string;parent_title:string|null}>>`select r.title,r.summary,r.body,p.title as parent_title from resources r left join resources p on p.id=r.parent_id where r.id=${resourceId}`;
  if(!r)throw new Error("Resource missing during index refresh.");
  const body=[r.summary&&!r.body.startsWith(r.summary)?r.summary:'',r.body].filter(Boolean).join('\n\n');
  const chunks=chunkResource({title:r.title,context:r.parent_title??undefined,body});
  await tx`delete from passages where resource_id=${resourceId} and ordinal>=${chunks.length}`;
  for(const p of chunks)await tx`insert into passages(resource_id,ordinal,heading,content,content_hash,token_estimate,embedding) values(${resourceId},${p.ordinal},${p.heading},${p.content},${p.contentHash},${p.tokenEstimate},null) on conflict(resource_id,ordinal) do update set heading=excluded.heading,content=excluded.content,content_hash=excluded.content_hash,token_estimate=excluded.token_estimate,embedding=case when passages.content_hash=excluded.content_hash then passages.embedding else null end`;
}
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required.");
const db = postgres(url, { max: 1, prepare: false, onnotice: () => {}, ssl: /localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url) ? false : "require" });
type Row = { id: string; slug: string; title: string; summary: string; body: string; status: string; kind: string; parent_slug: string | null };
const slugs = [...review.edits.map(row => row.slug), ...review.transcriptGroup.members.map(row => row.slug)];
const changed = (a: Row, b: Row) => a.title !== b.title || a.summary !== b.summary || a.body !== b.body;
const embed: Embedder = async texts => {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY is required before fragment archival.");
  const response = await fetch("https://api.openai.com/v1/embeddings", { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ model: process.env.EMBEDDING_MODEL || "text-embedding-3-small", input: texts }), signal: AbortSignal.timeout(90000) });
  if (!response.ok) throw new Error(`Embedding preparation failed (${response.status}); fragments remain available.`);
  const data = await response.json() as { data: Array<{ index: number; embedding: number[] }> };
  const rows = data.data.sort((a,b) => a.index-b.index);
  if (rows.length !== texts.length || rows.some((row,i) => row.index !== i || row.embedding.length !== 1536 || row.embedding.some(n=>!Number.isFinite(n)))) throw new Error("Invalid embeddings; fragments remain available.");
  return rows.map(row=>row.embedding);
};
try {
  const original = await db<Row[]>`select r.id,r.slug,r.title,r.summary,r.body,r.status,r.kind,p.slug as parent_slug from resources r left join resources p on p.id=r.parent_id where r.slug=any(${slugs}::text[])`;
  const planned = applyWorkplaceEditorial(original);
  const bySlug = new Map(original.map(row=>[row.slug,row]));
  const updates = planned.filter(row=>changed(bySlug.get(row.slug)!,row));
  const group = review.transcriptGroup;
  const canonical = planned.find(row=>row.slug===group.canonicalSlug)!;
  const fragments = original.filter(row=>group.members.some(member=>member.slug===row.slug)&&row.slug!==group.canonicalSlug);
  if (canonical.status !== "published" || fragments.some(row=>!["published","archived"].includes(row.status))) throw new Error("Publication state changed; review before backfill.");
  const summary = { changedReadings: updates.length, fragmentsToArchive: fragments.filter(row=>row.status!=="archived").length, canonical: canonical.slug };
  if (!process.argv.includes("--apply")) console.log(JSON.stringify({ dryRun: true, ...summary }));
  else {
    if (!process.env.OPENAI_API_KEY) throw new Error("Prepare current embeddings before applying this backfill.");
    await db.begin(async tx=>{
      await tx`set local lock_timeout='5s'`;
      const locked = await tx<Row[]>`select r.id,r.slug,r.title,r.summary,r.body,r.status,r.kind,p.slug as parent_slug from resources r left join resources p on p.id=r.parent_id where r.slug=any(${slugs}::text[]) for update of r`;
      if (locked.length!==original.length || locked.some(row=>{const before=bySlug.get(row.slug);return !before||changed(row,before)||row.status!==before.status||row.parent_slug!==before.parent_slug||row.kind!==before.kind;})) throw new Error("A reviewed resource changed; no updates applied.");
      for (const row of updates) {
        const before=bySlug.get(row.slug)!;
        await tx`insert into resource_revisions(resource_id,title,summary,body,changed_by,note) values(${row.id},${before.title},${before.summary},${before.body},'Program owner via authorized implementation','Snapshot before reviewed Workplace clarity and transcript consolidation.')`;
        await tx`update resources set title=${row.title},summary=${row.summary},body=${row.body},updated_at=now() where id=${row.id}`;
        await tx`insert into resource_events(resource_id,action,actor,note) values(${row.id},'edited','Program owner via authorized implementation','Applied exact reviewed Workplace editorial fields; original source retained in revisions.')`;
        await refreshPassageText(tx,row.id);
      }
    });
    for (const row of planned.filter(row=>row.status==='published')) await reindexResource(db,row.id,embed,{allowEmbeddingRetry:true});
    if (!process.argv.includes("--defer-archive")) await db.begin(async tx=>{
      await tx`set local lock_timeout='5s'`;
      const locked = await tx<Row[]>`select r.id,r.slug,r.title,r.summary,r.body,r.status,r.kind,p.slug as parent_slug from resources r left join resources p on p.id=r.parent_id where r.slug=any(${group.members.map(m=>m.slug)}::text[]) for update of r`;
      const complete=locked.find(row=>row.slug===group.canonicalSlug);
      if(!complete||complete.body!==group.body||complete.status!=='published'||complete.parent_slug!==group.parentSlug||complete.kind!=='transcript')throw new Error('Complete replacement changed; fragments not archived.');
      const [ready]=await tx<Array<{ready:boolean}>>`select exists(select 1 from passages where resource_id=${complete.id}) and not exists(select 1 from passages where resource_id=${complete.id} and embedding is null) as ready`;
      if(!ready.ready)throw new Error('Complete replacement is not fully indexed; fragments not archived.');
      for(const row of locked.filter(row=>row.slug!==group.canonicalSlug)) {
        const member=group.members.find(member=>member.slug===row.slug)!;
        if(row.body!==member.body||row.parent_slug!==group.parentSlug||row.kind!=='transcript')throw new Error('Fragment source changed; archival aborted.');
        if(row.status==='archived')continue;
        if(row.status!=='published')throw new Error('Fragment publication changed; archival aborted.');
        const [dependent]=await tx<Array<{count:number}>>`select count(*)::int as count from resources where parent_id=${row.id} and status='published'`;
        if(dependent.count)throw new Error('Fragment has published children; review required.');
        await tx`insert into resource_revisions(resource_id,title,summary,body,changed_by,note) values(${row.id},${row.title},${row.summary},${row.body},'Program owner via authorized implementation','Original fragment retained before consolidation into complete practice reading.')`;
        await tx`insert into resource_links(from_id,to_id,kind) select ${complete.id}::uuid,to_id,kind from resource_links where from_id=${row.id} and to_id<>${complete.id} on conflict do nothing`;
        await tx`insert into resource_links(from_id,to_id,kind) select from_id,${complete.id}::uuid,kind from resource_links where to_id=${row.id} and from_id<>${complete.id} on conflict do nothing`;
        await tx`update resources set status='archived',archived_at=now(),updated_at=now() where id=${row.id}`;
        await tx`insert into resource_events(resource_id,action,actor,note) values(${row.id},'archived','Program owner via authorized implementation',${'Complete original practice reading: /r/'+complete.slug})`;
      }
    });
    console.log(JSON.stringify({applied:true,archivalDeferred:process.argv.includes("--defer-archive"),...summary}));
  }
} finally { await db.end(); }
