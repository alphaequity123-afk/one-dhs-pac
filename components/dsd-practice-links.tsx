import Link from "next/link";
import { guides, guideFor, matchingGuides } from "@/lib/dsd-practice/guides";
import { currentUnit } from "@/lib/unit";
import { sources } from "@/lib/dsd-practice/sources";
export function DsdPracticeLinks({ query, context, compact = false }: { query?: string; context?: string; compact?: boolean }) {
  if (currentUnit().id !== "dsd") return null;
  const match = context ? guideFor(context) : undefined;
  if(context && !match) return <aside className="card" style={{marginBlock:"1.5rem"}}><h2>Connect this reading to your DSD work</h2><p>Choose the task you are working on to find a disability-services example and questions for applying the learning.</p><Link href="/practice/disability">Choose a work situation</Link></aside>;
  if(context && match) return <section className="card dsd-practice-links" aria-label="DSD application"><h2>Use this in DSD: {match.title.charAt(0).toLowerCase()+match.title.slice(1)}</h2><p>{match.summary}</p><p>{match.scenario}</p><p><strong>A useful work product:</strong> {match.output}</p><p><Link href={`/practice/disability/${match.id}`}>Try the situation and review your approach</Link></p><details><summary>Sources for this application</summary><p>This is an illustrative DSD learning application. It does not change the original source’s scope.</p><ul>{match.sources.map(id=><li key={id}><a href={sources[id].url}>{sources[id].title}</a></li>)}</ul></details></section>;
  const items = query ? matchingGuides(query) : match ? [match] : compact ? guides.slice(0, 3) : guides;
  if (!items.length) return null;
  return <section className="dsd-practice-links" aria-label="Disability services in practice">
    <h2>{context ? "Apply this in disability-services work" : "Disability services in practice"}</h2>
    <p>{context ? "Use a DSD work example to connect this material with a decision, conversation or responsibility. The original source retains its own scope." : "Work through a realistic situation, review your choices and prepare something you can use. These learning guides connect disability rights, access and culture to DSD responsibilities."}</p>
    <ul className="cards">{items.map(g => <li className="card" key={g.id}><h3><Link href={`/practice/disability/${g.id}`}>{g.title}</Link></h3><p>{g.summary}</p></li>)}</ul>
    {compact || context ? <p><Link href="/practice/disability">Explore all disability practice guides</Link></p> : null}
  </section>;
}
