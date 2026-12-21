import Link from "next/link";
import { guides } from "@/lib/dsd-practice/guides";
import { sources } from "@/lib/dsd-practice/sources";
import "./practice.css";
export const metadata = { title: "Disability services in practice" };

// Owner decision 2026-11-22: calmer page. Guides in four short headed lists; sources in one section that opens on request.
const GROUPS: { title: string; ids: string[] }[] = [
  { title: "Support people’s choices", ids: ["community-living", "employment-first", "person-centered", "intercultural"] },
  { title: "Hiring and the workplace", ids: ["connect-700", "accessible-hiring", "orientation", "leadership"] },
  { title: "Communication and engagement", ids: ["communication", "outreach", "rights"] },
  { title: "Projects, data and resources", ids: ["service-design", "data", "funding"] },
];

export default function PracticeIndex() {
  const byId = new Map(guides.map(g => [g.id, g]));
  const grouped = new Set(GROUPS.flatMap(g => g.ids));
  const rest = guides.filter(g => !grouped.has(g.id)).map(g => g.id);
  const groups = rest.length ? [...GROUPS, { title: "More guides", ids: rest }] : GROUPS;
  return <div className="shell dsd-practice"><p className="crumbs"><Link href="/">Home</Link> › Practice</p><h1>Disability services in everyday decisions</h1><p className="reading">Think of a decision that could affect someone’s choices at work or in the community. Find a similar situation below, try a response and make a note of what you’d like to do next.</p>
    <p>The seven principles in <Link href="/understanding-into-action">Understanding into Action</Link> can help you listen, adapt and follow up.</p>
    <div className="practice-groups">{groups.map((group, i) => <section key={group.title} aria-labelledby={`practice-group-${i}`}><h2 id={`practice-group-${i}`}>{group.title}</h2><ul>{group.ids.flatMap(id => { const g = byId.get(id); return g ? [<li key={g.id}><Link href={`/practice/disability/${g.id}`}>{g.title}</Link></li>] : []; })}</ul></section>)}</div>
    <section className="practice-try" aria-labelledby="practice-try"><h2 id="practice-try">What would help you prepare?</h2><ul>
      <li><Link href="/practice/manual-companion">Use the Practice Companion</Link><span>Find a CBSM job aid, related training or support for a policy question.</span></li>
      <li><Link href="/one-dsd/workplace/project-practice/policy-tools">Work through an HCBS policy or program change</Link><span>Who could lose access during the change? Plan how people can keep getting support.</span></li>
      <li><Link href="/practice/analysis-toolkit">Analyze a policy or program</Link><span>Compare options, consider who benefits and decide how to tell whether the change helps.</span></li>
      <li><Link href="/practice/plain-language">Rewrite it in plain language</Link><span>Turn dense notice language into words people can act on.</span></li>
      <li><Link href="/minnesota-communities/prepare">Prepare for a conversation</Link><span>Plan what to ask and what people may need to take part.</span></li>
      <li><Link href="/minnesota-communities/assumptions">Check your assumptions</Link><span>Consider another explanation before you decide how to respond.</span></li>
    </ul></section>
    <details id="sources" className="practice-sources"><summary>Sources behind the practice</summary><p>Follow the linked authority for current procedures. A resource’s inclusion does not imply a partnership or endorsement.</p><ul>{Object.entries(sources).map(([id, s]) => <li key={id}><a href={s.url}>{s.title}</a> <span className="meta">{s.type}</span></li>)}</ul></details></div>;
}
