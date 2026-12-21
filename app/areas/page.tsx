import { PageBand } from "@/components/page-band";
import { resourceCount } from "@/lib/kb/list-labels";
import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import { redirect } from "next/navigation";
import { databaseConfigured } from "@/lib/db";
import { Unavailable } from "@/components/unavailable";
import { AREAS } from "@/lib/workforce/areas";
import { areaCounts } from "@/lib/workforce/resources";

export const metadata = { title: "Across DHS" };
export const dynamic = "force-dynamic";

/** The administrations, offices and divisions, each with what concerns its work. */
export default async function AreasPage() {
  if (currentUnit().id === "dsd") redirect("/start");
  if (!databaseConfigured()) return <Unavailable what="Across DHS" />;
  const counts = await areaCounts();
  const groups: Array<[string, typeof AREAS[number][]]> = [
    ["Administrations", AREAS.filter(a => a.kind === "administration")],
    ["Agency offices", AREAS.filter(a => a.kind === "office")],
  ];
  return <div className="shell">
    <PageBand title={"Across DHS"} lead="Explore the programs and offices across the department." image="/images/home/people-access-culture-hero.webp"><p className="reading">Explore resources connected to the programs and responsibilities of each administration and office. Many resources are useful across DHS, so you can also explore other areas when their work relates to yours.</p></PageBand>
    <section><h2>DHS news and health care providers</h2><p className="reading">Agency updates, federal Medicaid changes and how Medical Assistance works with each kind of provider, with links to the original DHS pages.</p><p><Link href="/dhs-updates">Read DHS news and provider summaries</Link></p></section>
    {groups.map(([title, areas]) => <section key={title}>
      <h2>{title}</h2>
      <ul className="cards">{areas.map(a => <li className="card" key={a.id}>
        <h3><Link href={`/areas/${a.id}`}>{a.title}</Link></h3>
        <p>{a.about}</p>
        {AREAS.filter(c => c.parent === a.id).map(c => <p key={c.id} className="meta"><Link href={`/areas/${c.id}`}>{c.title}</Link></p>)}
        {resourceCount(counts.get(a.id)) ? <p className="meta">{resourceCount(counts.get(a.id))}</p> : null}
      </li>)}</ul>
    </section>)}
  </div>;
}
