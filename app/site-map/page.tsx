import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import { siteMapGroups } from "@/lib/site-map";

export const metadata = { title: "Site map" };

export default function SiteMap() {
  const unit = currentUnit();
  return <div className="shell">
    <h1>Site map</h1>
    <p className="reading">Browse {unit.short} by subject or look for a tool you’ve used before.</p>
    {siteMapGroups(unit.id).map((group, index) => <section key={group.title} aria-labelledby={`site-map-${index}`}>
      <h2 id={`site-map-${index}`}>{group.title}</h2>
      <ul className="list">{group.links.map(([label, href]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul>
    </section>)}
  </div>;
}
