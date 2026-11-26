import Link from "next/link";
import { notFound } from "next/navigation";
import { databaseConfigured,sql } from "@/lib/db";
import { RESOURCE_HOMES } from "@/lib/kb/organization";
import { kindLabel } from "@/lib/labels";
export const dynamic="force-dynamic";
export default async function ResourceArea({params,searchParams}:{params:Promise<{home:string}>;searchParams:Promise<{page?:string}>}){
 const {home}=await params;const area=RESOURCE_HOMES.find(a=>a.id===home);if(!area)notFound();
 const query=await searchParams;const requested=/^\d{1,8}$/.test(query.page||"")?Number(query.page):1;
 if(!databaseConfigured())return <div className="shell"><h1>{area.title}</h1><p>The catalog is temporarily unavailable.</p></div>;
 const db=sql();const [count]=await db<{total:number}[]>`select count(*)::int as total from resources r join resource_catalog_classification c on c.resource_id=r.id where r.status='published' and c.primary_home=${home} and (r.title !~* 'Water We Swim In' or r.slug = 'workplace-water-reflection')`;
 const pages=Math.max(1,Math.ceil(count.total/24)),page=Math.max(1,Math.min(requested,pages));
 const rows=await db<{slug:string;title:string;summary:string;kind:string;topic_tags:string[]}[]>`select r.slug,r.title,r.summary,r.kind,c.topic_tags from resources r join resource_catalog_classification c on c.resource_id=r.id where r.status='published' and c.primary_home=${home} and (r.title !~* 'Water We Swim In' or r.slug = 'workplace-water-reflection') order by r.title,r.slug limit 24 offset ${(page-1)*24}`;
 return <div className="shell"><nav aria-label="Breadcrumb"><Link href="/library">Library</Link> / {area.title}</nav><h1>{area.title}</h1><p>{area.description}</p>{home==="workplace"?<p><Link href="https://dsd-web-production-3080eb48.up.railway.app/one-dsd/workplace">Open the curated One DSD Workplace pathways</Link></p>:null}<p>{count.total} resources. Each has one primary home; related sections link to the same resource.</p><ul className="cards">{rows.map(r=><li className="card" key={r.slug}><p className="meta">{kindLabel(r.kind)}</p><h2><Link href={`/r/${r.slug}`}>{r.title}</Link></h2><p>{r.summary}</p></li>)}</ul><nav aria-label="Resource pages">{page>1?<Link href={`?page=${page-1}`}>Previous</Link>:null}<span> Page {page} of {pages} </span>{page<pages?<Link href={`?page=${page+1}`}>Next</Link>:null}</nav></div>;
}
