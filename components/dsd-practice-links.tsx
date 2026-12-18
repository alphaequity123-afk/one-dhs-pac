import Link from "next/link";
import { guides, guideFor, matchingGuides } from "@/lib/dsd-practice/guides";
import { currentUnit } from "@/lib/unit";
import { sources } from "@/lib/dsd-practice/sources";
export function DsdPracticeLinks({ query, context, compact = false }: { query?: string; context?: string; compact?: boolean }) {
  if (currentUnit().id !== "dsd") return null;
  const match = context ? guideFor(context) : undefined;
  if(context && !match) return <aside className="card" style={{marginBlock:"1.5rem"}}><h2>Connect this reading to your DSD work</h2><p>Try a situation close to the one you’re facing and consider what you’d like to ask.</p><Link href="/practice/disability">Choose a work situation</Link></aside>;
  if(context && match) return <section className="card dsd-practice-links" aria-label="DSD application"><h2>{match.title}</h2><p>{match.summary}</p><p>{match.scenario}</p><p>{match.output}</p><p><Link href={`/practice/disability/${match.id}`}>Try the situation and review your approach</Link></p><details><summary>Where to check the guidance</summary><p>This example explores a DSD decision. Check the original guidance to see what applies to your situation.</p><ul>{match.sources.map(id=><li key={id}><a href={sources[id].url}>{sources[id].title}</a></li>)}</ul></details></section>;
  const items = query ? matchingGuides(query) : match ? [match] : compact ? guides.slice(0, 3) : guides;
  if (!items.length) return null;
  return <section className="dsd-practice-links" aria-label="Disability services in practice">
    <h2>{context ? "Apply this in disability-services work" : "Disability services in practice"}</h2>
    <p>{context ? "Consider how the guidance might apply to a conversation or decision in DSD." : "Choose a situation that feels familiar. You can try a response and draft a next step that makes sense for your role."}</p>
    <ul className="cards">{items.map(g => <li className="card" key={g.id}><h3><Link href={`/practice/disability/${g.id}`}>{g.title}</Link></h3><p>{g.summary}</p></li>)}</ul>
    {compact || context ? <p><Link href="/practice/disability">Explore all disability practice guides</Link></p> : null}
  </section>;
}
