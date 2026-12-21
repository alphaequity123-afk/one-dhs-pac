import Link from "next/link";
import { WhereThisFits } from "@/components/where-this-fits";
import { repairedSourceUrl } from "@/lib/kb/external-link-repairs";
import { currentUnit } from "@/lib/unit";
import { upcomingObservances, observanceDate } from "@/lib/calendar";
import { publishedCalendarCommunities } from "@/lib/calendar-communities";

export const dynamic = "force-dynamic";
export function generateMetadata() { return { title: currentUnit().calendar }; }

export default async function Calendar() {
  const upcoming = upcomingObservances(undefined, 60);
  const communities = await publishedCalendarCommunities(upcoming.flatMap(entry => entry.communities));
  const unit = currentUnit();
  // The full calendar by community or month is a page of this application on both sites since 2026-12-07.
  const fullCalendar = true;
  return <div className="shell">
    <p className="crumbs"><Link href="/">{unit.short}</Link> › Culture Calendar</p>
    <h1>{unit.calendar}</h1>
    <p className="reading">Explore upcoming observances across Minnesota communities. Follow each source for current details; dates and ways of observing can differ among communities and individuals.</p>
    {currentUnit().id === "dsd" ? <>
    <p className="reading">For DSD teams, an observance can open a conversation about disability, culture and belonging. Ask people how they want to participate; avoid making anyone represent a whole group. Make activities accessible and connect learning to a change in everyday work.</p>
    <p><Link href="/practice/disability/intercultural">Examine an assumption</Link> · <Link href="/practice/disability/communication">Plan an accessible meeting</Link></p>
    </> : null}
    {fullCalendar ? <p><Link href="/minnesota-communities/calendar">Browse the full calendar by community or month</Link>. Observance dates are not announcements of a public event.</p> : <p>Observance dates are not announcements of a public event.</p>}
    {!upcoming.length ? <p>{fullCalendar ? "No later observance dates are loaded yet. Explore the full calendar and check its sources for current dates." : "No later observance dates are loaded yet. Explore the observance readings below and check their sources for current dates."}</p> : null}
    <ul className="list">{upcoming.map(entry => <li key={`${entry.id}-${entry.start}`} id={`${entry.id}-${entry.start}`}>
      {/* Accessibility (WCAG 2.4.6): some observances are kept by several communities and so appear more than
          once with the same name. The visible heading is unchanged; the communities are named for screen readers. */}
      <h2>{entry.name}<span className="sr-only">{`: ${entry.communities.map(id => communities.find(community => community.id === id)?.title ?? id.replace(/-/g, " ").replace(/\b\w/g, letter => letter.toUpperCase())).join(", ")}`}</span></h2>
      <p>{observanceDate(entry.start)}{entry.end !== entry.start ? `–${observanceDate(entry.end)}` : ""}{!entry.confirmed ? " · Date to confirm with the source" : ""}</p>
      {communities.filter(community => entry.communities.includes(community.id)).map(community => <p key={community.id}>
        <Link href={community.href}>{community.title}: context and perspectives</Link>{fullCalendar ? <>{" · "}<Link href={community.calendarHref}>More dates connected with {community.title}</Link></> : null}
      </p>)}
      {/* A community without its own page here still gets named, so two entries with one name can be told apart. */}
      {entry.communities.filter(id => !communities.some(community => community.id === id)).map(id => <p key={id}>{id.replace(/-/g, " ").replace(/\b\w/g, letter => letter.toUpperCase())} community</p>)}
      {entry.sources.map(source => { const href=repairedSourceUrl(source.href); return <p key={source.href}>{href?<a href={href}>{source.title}</a>:source.title}</p>; })}
    </li>)}</ul>
    {upcoming.length ? <WhereThisFits place="calendar" /> : null}
    <p><Link href="/library?collection=cultural-calendar">Explore the full collection of observance readings</Link></p>
  </div>;
}
