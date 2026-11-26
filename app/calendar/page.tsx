import Link from "next/link";
import { repairedSourceUrl } from "@/lib/kb/external-link-repairs";
import { currentUnit } from "@/lib/unit";
import { upcomingObservances, observanceDate } from "@/lib/calendar";

export const dynamic = "force-dynamic";
export function generateMetadata() { return { title: currentUnit().calendar }; }

export default function Calendar() {
  const upcoming = upcomingObservances(undefined, 60);
  const unit = currentUnit();
  return <div className="shell">
    <p className="crumbs"><Link href="/">{unit.short}</Link> › Culture Calendar</p>
    <h1>{unit.calendar}</h1>
    <p className="reading">Explore upcoming observances across Minnesota communities. Follow each source for current details; dates and ways of observing can differ among communities and individuals.</p>
    <p className="reading">For DSD teams, an observance can open a conversation about disability, culture and belonging. Ask people how they want to participate; avoid making anyone represent a whole group. Make activities accessible and connect learning to a change in everyday work.</p>
    <p><Link href="/practice/disability/intercultural">Examine an assumption</Link> · <Link href="/practice/disability/communication">Plan an accessible meeting</Link></p>
    <ul className="list">{upcoming.map(entry => <li key={`${entry.id}-${entry.start}`} id={`${entry.id}-${entry.start}`}>
      <h2>{entry.name}</h2>
      <p>{observanceDate(entry.start)}{entry.end !== entry.start ? `–${observanceDate(entry.end)}` : ""}{!entry.confirmed ? " · Date to confirm with the source" : ""}</p>
      {entry.sources.map(source => { const href=repairedSourceUrl(source.href); return <p key={source.href}>{href?<a href={href}>{source.title}</a>:source.title}</p>; })}
    </li>)}</ul>
    <p><Link href="/library?collection=cultural-calendar">Explore the full collection of observance readings</Link></p>
  </div>;
}
