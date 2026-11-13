import Link from "next/link";
import { TIERS } from "@/lib/labels";
import { AskForm } from "@/components/ask-form";

export default function HomePage() {
  return <>
    <section className="hero"><div className="shell">
      <h1>People, Access and Culture</h1>
      <p className="lede">Learning, guidance and tools for equity in the work and workplace of the Minnesota Department of Human Services.</p>
      <AskForm compact />
    </div></section>
    <div className="shell">
      <h2>Learn at your level</h2>
      <ul className="cards">{TIERS.map(tier => <li className="card" key={tier.id}>
        <h3>{tier.label}</h3><p>{tier.blurb}</p>
        <Link className="more" href={`/learn?tier=${tier.id}`}>Open {tier.label} courses</Link>
      </li>)}</ul>
      <h2>Look something up</h2>
      <ul className="cards">
        <li className="card"><h3>Library</h3><p>Policies, job aids, checklists, toolkits and readings.</p><Link className="more" href="/library">Open the Library</Link></li>
        <li className="card"><h3>Minnesota communities</h3><p>Community briefs, culture profiles and organizations.</p><Link className="more" href="/library?collection=minnesota-communities">Open Communities</Link></li>
        <li className="card"><h3>Ask</h3><p>Ask a question and get an answer that cites the exact passage behind every claim.</p><Link className="more" href="/ask">Open Ask</Link></li>
      </ul>
    </div>
  </>;
}
