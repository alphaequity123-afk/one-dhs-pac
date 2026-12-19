import Link from "next/link";
import { redirect } from "next/navigation";
import { currentOwner } from "@/lib/auth";
import { databaseConfigured, sql } from "@/lib/db";
import { browse, type ResourceStatus } from "@/lib/kb/resources";
import { kindLabel, tierLabel } from "@/lib/labels";
import { Unavailable } from "@/components/unavailable";
import { signOut } from "./actions";

export const metadata = { title: "Manage resources" };
export const dynamic = "force-dynamic";
const STATUSES: ResourceStatus[] = ["published", "unpublished", "draft", "archived"];

export default async function ManagePage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  if (!(await currentOwner())) redirect("/manage/login");
  if (!databaseConfigured()) return <Unavailable what="Resource management" />;
  const params = await searchParams;
  const status = STATUSES.find(s => s === params.status) ?? "published";
  const q = params.q?.trim() || undefined;
  const [rows, counts] = await Promise.all([
    browse({ status, q, topLevelOnly: !q, limit: 200 }),
    sql()<Array<{ status: string; count: number }>>`select status::text, count(*)::int as count from resources group by 1`,
  ]);
  return <div className="shell">
    <h1>Manage resources</h1>
    <p><Link href="/manage/inside-dsd">Review Inside DSD ideas and follow-up</Link></p>
    <p><Link href="/manage/quality">Quality checks, staff feedback and improvement queue</Link></p>
    <p>Choose a resource to edit its wording or decide where it should appear. Before changing a course’s publication status, check how that could affect access to its lessons.</p>
    <p>{STATUSES.map(s => <Link key={s} className="tool" style={{ marginRight: ".4rem" }} aria-current={s === status ? "page" : undefined} href={`/manage?status=${s}`}>{s[0].toUpperCase() + s.slice(1)} ({(counts.find(c => c.status === s)?.count ?? 0).toLocaleString("en-US")})</Link>)}</p>
    <form action="/manage" role="search" style={{ maxWidth: "36rem" }}>
      <input type="hidden" name="status" value={status} />
      <label htmlFor="manage-q">Find by title</label>
      <div className="ask-box"><input id="manage-q" type="search" name="q" defaultValue={q ?? ""} /><button className="button" type="submit">Find</button></div>
    </form>
    <table className="grid-table">
      <caption>Resources matching the selected status and title search</caption>
      <thead><tr><th scope="col">Resource</th><th scope="col">Type</th><th scope="col">Level</th><th scope="col">Updated</th></tr></thead>
      <tbody>{rows.map(r => <tr key={r.id}>
        <td><Link href={`/manage/${r.id}`}>{r.parent_title ? `${r.parent_title} › ` : ""}{r.title}</Link></td>
        <td>{kindLabel(r.kind)}</td><td>{tierLabel(r.tier)}</td><td>{r.updated_at.toISOString().slice(0, 10)}</td>
      </tr>)}</tbody>
    </table>
    {rows.length === 200 ? <p className="meta">You’re seeing the first 200 resources. Search by title to narrow the list.</p> : null}
    <form action={signOut}><button className="button secondary" type="submit">Sign out</button></form>
  </div>;
}
