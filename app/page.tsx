import Link from "next/link";
import { TIERS } from "@/lib/labels";
import { AskForm } from "@/components/ask-form";

export default function HomePage() {
  return <>
    <section className="hero"><div className="shell">
      <h1>People, Access and Culture</h1>
      <p className="lede">Build the knowledge and judgment to improve access, strengthen working relationships, and respond to the communities served by the Minnesota Department of Human Services.</p>
      <AskForm compact />
    </div></section>
    <div className="shell">
      <h2>Choose learning for the work ahead</h2>
      <p className="reading">Explore shared concepts, work through practical decisions, or examine responsibilities that extend across teams and systems. Choose the depth that fits your purpose; the levels describe the learning, not your ability or job title.</p>
      <ul className="cards">{TIERS.map(tier => <li className="card" key={tier.id}>
        <h3>{tier.label}</h3><p>{tier.blurb}</p>
        <Link className="more" href={`/learn?tier=${tier.id}`}>Open {tier.label} courses</Link>
      </li>)}</ul>
      <h2>Find guidance for a specific question</h2>
      <ul className="cards">
        <li className="card"><h3>Library</h3><p>Find policy references, practical tools, and readings that support a decision or task. Follow the original source when you need the governing requirements.</p><Link className="more" href="/library">Open the Library</Link></li>
        <li className="card"><h3>Minnesota communities</h3><p>Explore community histories, perspectives, and organizations to prepare for informed engagement. Use the material to develop questions, then learn directly from the people involved.</p><Link className="more" href="/library?collection=minnesota-communities">Explore Minnesota communities</Link></li>
        <li className="card"><h3>Ask</h3><p>Describe your question and the work it concerns. Ask connects an explanation to the supporting resources so you can examine the evidence and its limits.</p><Link className="more" href="/ask">Open Ask</Link></li>
      </ul>
    </div>
  </>;
}
