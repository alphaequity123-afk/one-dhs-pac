import Link from "next/link";
import { notFound } from "next/navigation";
import { databaseConfigured, sql } from "@/lib/db";
import { unitId } from "@/lib/unit";
import { practiceFormat } from "@/lib/kb/practice-formats";
import { staffVisible } from "@/lib/kb/staff-visibility";
import { Unavailable } from "@/components/unavailable";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{format: string}>; searchParams: Promise<{page?: string; q?: string}> };

export default async function PracticeFormats({params, searchParams}: Props) {
  const format = practiceFormat((await params).format);
  if (unitId() !== "dsd" || !format) notFound();
  if (!databaseConfigured()) return <Unavailable what={format.title}/>;
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 120) : "";
  const requested = /^\d{1,6}$/.test(query.page ?? "") ? Math.max(1, Number(query.page)) : 1;
  const size = 24;
  const db = sql();
  const rows = await db<{slug: string; title: string; parent_title: string | null; standalone: boolean}[]>`
    select r.slug, r.title, parent.title as parent_title, r.kind::text = any(${[...format.kinds]}::text[]) as standalone
    from resources r left join resources parent on parent.id = r.parent_id
    where r.status = 'published' and (parent.id is null or parent.status = 'published') and ${staffVisible(db)}
      and (r.kind::text = any(${[...format.kinds]}::text[]) or position(${"\n" + format.heading + "\n"} in E'\n' || r.body || E'\n') > 0)
      and (${q} = '' or strpos(lower(r.title), lower(${q})) > 0 or strpos(lower(parent.title), lower(${q})) > 0)
    order by standalone desc, lower(coalesce(parent.title, r.title)), lower(r.title), r.slug
    limit ${size + 1} offset ${(requested - 1) * size}`;
  const href = (page: number) => "?" + new URLSearchParams({page: String(page), ...(q ? {q} : {})});
  return <div className="shell"><nav aria-label="Breadcrumb"><Link href="/library">Library</Link> / {format.title}</nav>
    <h1>{format.title}</h1><p>Open a standalone resource or go to the activity within a course or lesson.</p>
    <form role="search"><label htmlFor="format-search">Search by resource or course title</label>
      <div className="ask-box"><input id="format-search" type="search" name="q" defaultValue={q}/><button className="button">Search</button></div></form>
    {rows.length === 0 ? <p>No resources on this page. <Link href={href(1)}>Return to the first page</Link></p> : null}
    <ul className="list">{rows.slice(0,size).map(row => <li key={row.slug}><Link href={`/r/${row.slug}${row.standalone ? "" : "#" + format.anchor}`}>
      {row.parent_title ? row.parent_title + " › " : ""}{row.title}</Link><div className="meta">{row.standalone ? "Standalone resource" : format.heading}</div></li>)}</ul>
    <nav className="library-pagination" aria-label="Results pages">{requested > 1 ? <Link href={href(requested - 1)}>Previous</Link> : null}<span>Page {requested}</span>{rows.length > size ? <Link href={href(requested + 1)}>Next</Link> : null}</nav>
  </div>;
}
