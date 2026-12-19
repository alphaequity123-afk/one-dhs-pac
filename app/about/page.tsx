import Link from "next/link";
import { currentUnit } from "@/lib/unit";

export function generateMetadata() { return { title: `About ${currentUnit().short}` }; }

/**
 * Moved from the original One DSD app on 2026-12-07 and written for both sites. One DSD links to its charter;
 * One DHS describes the agency-wide site. Owner rules: the site is never called a program.
 */
export default function AboutPage() {
  const unit = currentUnit();
  const dsd = unit.id === "dsd";
  return <div className="shell">
    <h1>About {unit.name}</h1>
    <p className="reading">{dsd
      ? "If you work in the Disability Services Division at the Minnesota Department of Human Services, you might be helping someone weigh service options or preparing to change how a service works. You can explore an example, check the guidance and decide who else to involve."
      : "This site is for staff across the Minnesota Department of Human Services. You may be writing a notice, answering a question or deciding how a service works. You can explore an example, check the guidance and consider who else to involve."}</p>

    <h2>What shapes the way you see a decision?</h2>
    <p className="reading">Think of a time a colleague saw a situation differently. What did each of you notice? Your experiences and cultural background can shape what feels familiar, whose advice you seek and what you might miss.</p>
    <p className="reading">You can take time to think privately, revisit a choice or try a conversation. No one is asked to agree, and the site doesn’t rank people, teams or beliefs.</p>

    <h2>{dsd ? "Our connection to DHS" : "How the two sites relate"}</h2>
    {dsd
      ? <p className="reading">One DSD People, Access and Culture supports the Disability Services Division within the Aging and Disability Services Administration at Minnesota DHS. The DHS Equity Policy and ADSA’s implementation goals support the division’s equity work without replacing its judgment. One DHS People, Access and Culture serves the whole department.</p>
      : <p className="reading">This site serves the whole department. A companion site serves the Disability Services Division. The two share their learning and tools; examples from the division are labeled as such here.</p>}
    {dsd ? <p><Link href="/program-foundation">Read the charter</Link> · <Link href="/understanding-into-action">Understanding into Action</Link></p> : <p><Link href="/start">Begin with equity</Link> · <Link href="/understanding-into-action">Understanding into Action</Link></p>}

    <h2 id="participation-title">What you can choose</h2>
    <h3>Voluntary learning and practice</h3>
    <p className="reading">Reading, learning, reflection, Ask and working notes are voluntary. Notes you choose to keep stay in this browser on this computer unless you share them. They are not turned into a staff score or a supervisor report.</p>
    <h3>When a process is required</h3>
    <p className="reading">If a department process is required, you’ll find a link to the official record. Your voluntary learning doesn’t count as evidence of compliance.</p>

    <h2>Where to check the guidance</h2>
    <p className="reading">Each item shows its source, what it covers and its limits. Official sources, guidance written for this site and outside evidence are kept visibly distinct.</p>
    <p className="reading">You can get help here to research, compare, explain, draft and critique. Nothing here speaks for a person or makes decisions reserved for supervisors, equity directors and specialists, Human Resources, legal counsel, Tribal relations, policy owners or other responsible offices.</p>

    <h2>What this site does not hold</h2>
    <ul className="reading">
      <li>Client, medical, case, complaint, investigation or personnel details</li>
      <li>Hidden staff profiles, belief ratings or supervisor surveillance</li>
      <li>Legal conclusions or decisions owned by another office</li>
      <li>Protected assessment content or scoring methods</li>
    </ul>

    <h2>Reach the right person</h2>
    <p className="reading">Use the support pages to find the supervisor, equity director or specialist, policy owner or other office responsible for your work.</p>
    <p><Link className="button" href="/support">Find support</Link> <Link className="button secondary" href="/library">Explore the library</Link></p>
  </div>;
}
