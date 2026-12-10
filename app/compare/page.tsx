import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import { decisions } from "@/lib/staff-decisions";
import { staffScenarios } from "@/lib/staff-scenarios";
export const metadata = { title: "Compare the two staff experiences" };
export default function ComparePage() {
  const unit = currentUnit();
  return <div className="shell decision-detail"><h1>Compare the two staff experiences</h1>
    <p>Use the same example in each version. Alternate which version you try first across reviewers. Record your observations on a printed copy. Use fictional details.</p>
    <p><a href={"https://" + unit.id + ".peopleaccessculture.com/"}>{unit.short} current site (A)</a> · <Link href="/">{unit.short} {unit.id === "dsd" ? "combined build" : "comparison build"} (B)</Link></p>
    {unit.id === "dsd" ? staffScenarios.map(s => <section key={s.slug}><h2>{s.title}</h2><p>{s.situation}</p><Link href={"/staff-scenarios/" + s.slug}>Try this guided scenario</Link></section>) : decisions.slice(0, 3).map(d => <section key={d.id}><h2>{d.title}</h2><p>{d[unit.id]}</p><p>Finish with {d.output.toLowerCase()} and identify one source or uncertainty that affects your next step.</p></section>)}
    <h2>Record for each task</h2><table><caption>Staff comparison worksheet</caption><thead><tr><th scope="col">Observation</th><th scope="col">A</th><th scope="col">B</th></tr></thead><tbody>
      {["Time to first useful action", "Time to usable work product", "Where a choice or label caused hesitation", "Does the cited passage support the recommendation?", "What still needs a human decision?", "Which version would you use for this work, and why?"].map(label => <tr key={label}><th scope="row">{label}</th><td>________</td><td>________</td></tr>)}</tbody></table>
    <p>Compare the quality of the work as well as the time taken. A local preview and a public site can have different network and model response times.</p>
  </div>;
}
