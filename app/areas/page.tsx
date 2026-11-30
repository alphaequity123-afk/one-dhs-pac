import { HubConsultativeStrip } from "@/components/hub-consultative-strip";
import { PageBand } from "@/components/page-band";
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
    {groups.map(([title, areas]) => <section key={title}>
      <h2>{title}</h2>
      <ul className="cards">{areas.map(a => <li className="card" key={a.id}>
        <h3><Link href={`/areas/${a.id}`}>{a.title}</Link></h3>
        <p>{a.about}</p>
        {AREAS.filter(c => c.parent === a.id).map(c => <p key={c.id} className="meta"><Link href={`/areas/${c.id}`}>{c.title}</Link></p>)}
        <p className="meta">{counts.get(a.id) ?? 0} resources</p>
      </li>)}</ul>
    </section>)}
      <HubConsultativeStrip
      eyebrow="Shared One DHS backbone & division nodes"
      title="How administrations, equity committees, and equity teams plug in"
      guidance="One DHS provides the shared developmental spine, intercultural scenarios, and working draft tools. Each administration and division—starting with the Disability Services Division—connects its own program reality, equity committees and teams, and human consultation route."
      actions={[
        { label: "Explore the One DHS & Division Node model", href: "/practice-tracks", note: "See how divisions plug into the shared backbone without rebuilding from scratch." },
        { label: "Run a 15-minute facilitation with your equity team", href: "/practice-tracks#facilitation", note: "Download ready-to-use Minnesota intercultural scenarios for equity committees and teams." },
        { label: "Open Policy & Service Walk-Through Brief", href: "/work-packets?packet=policy-walkthrough", note: "Map interagency boundaries clearly across DHS, DCYF, and DCT before launching changes." },
      ]}
      guardrailNote="Where work touches Tribal Nations or sovereignty, route early through the ADSA Tribal Collective and the DHS Office of Indian Policy."
    />
</div>;
}
