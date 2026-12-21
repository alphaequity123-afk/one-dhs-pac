import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import { SixGoalsLine } from "@/components/six-goals-line";

export function generateMetadata() { return { title: `About ${currentUnit().short}` }; }

/**
 * Moved from the original One DSD app on 2026-12-07 and written for both sites. One DSD links to its charter;
 * One DHS describes the agency-wide site. Owner rules: the site is never called a program.
 */
export default function AboutPage() {
  const unit = currentUnit();
  const dsd = unit.id === "dsd";
  return <div className="shell">
    <p className="eyebrow">Purpose, trust and limits</p>
    <h1>About {unit.name}</h1>
    <p className="reading"><strong>A place to learn, plan and act.</strong> {dsd
      ? "This site supports staff of the Disability Services Division at the Minnesota Department of Human Services. It brings learning, evidence, practical tools and ways to reach the right person into one place, and it is honest about what it does and does not hold."
      : "This site supports staff across the Minnesota Department of Human Services. It brings learning, evidence, practical tools and ways to reach the right person into one place, and it is honest about what it does and does not hold."}</p>

    <h2>Built for the whole person, not only the job</h2>
    <p className="reading">The site has two purposes. It helps you examine a decision, learn a concept, prepare for a conversation or serve someone well. It also helps you grow in how you understand culture, including your own. Examining your own cultural background is real work here, whatever background you bring.</p>
    <p className="reading">The goal is genuine growth and better service. The site does not ask anyone to perform agreement, does not rank people, teams or beliefs, and never turns anyone’s learning into a score, a record or a label.</p>

    <h2>{dsd ? "Our connection to DHS" : "How the two sites relate"}</h2>
    {dsd
      ? <p className="reading">One DSD People, Access and Culture supports the Disability Services Division within the Aging and Disability Services Administration at Minnesota DHS. The DHS Equity Policy and ADSA’s implementation goals support the division’s equity work without replacing its judgment. One DHS People, Access and Culture serves the whole department.</p>
      : <p className="reading">This site serves the whole department. A companion site serves the Disability Services Division. The two share their learning and tools; examples from the division are labeled as such here.</p>}
    {dsd ? <p><Link href="/program-foundation">Read the charter</Link> · <Link href="/understanding-into-action">Understanding into Action</Link></p> : <p><Link href="/start">Begin with equity</Link> · <Link href="/understanding-into-action">Understanding into Action</Link></p>}
    <SixGoalsLine className="reading" />

    <h2 id="participation-title">You should know what happens before you take part</h2>
    <h3>Voluntary learning and practice</h3>
    <p className="reading">Reading, learning, reflection, Ask and working notes are voluntary. Notes you choose to keep stay in this browser on this computer unless you share them. They are not turned into a staff score or a supervisor report.</p>
    <h3>Required work stays distinct</h3>
    <p className="reading">When something here is part of a required department process, we say so plainly and point to the official record. Voluntary learning is never quietly turned into compliance evidence.</p>

    <h2>Guidance shows where it came from</h2>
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
