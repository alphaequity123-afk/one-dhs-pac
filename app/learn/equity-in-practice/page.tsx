import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import { EQUITY_VIDEOS } from "@/lib/equity-toolkit/media";
import { DSD_ONLY_LINKS, EQUITY_IN_PRACTICE_EXAMPLES, EQUITY_IN_PRACTICE_POLICY_LINKS, type LearnPageLink } from "@/lib/equity-toolkit/in-practice";
import { publishedLibraryLinks, type LibraryLink } from "@/lib/equity-toolkit/library-links";
import { EquityVideo } from "@/components/equity-toolkit/equity-video";
import { ResourceDownloads } from "@/components/resource-downloads";
import "@/components/equity-toolkit/equity-toolkit.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "People, Access and Culture in Practice", description: "Understand the Equity Outcome Map and explore examples from the Disability Services Division that connect goals with everyday work." };

/** A /library/<id> link opens its published resource here; other links stay, except division tools on One DHS. */
function usableLinks(links: readonly LearnPageLink[], library: LibraryLink[], dsd: boolean): LearnPageLink[] {
  return links.flatMap(link => {
    const id = /^\/library\/([a-z0-9-]+)$/.exec(link.href)?.[1];
    if (id) { const found = library.find(item => item.id === id); return found ? [{ ...link, href: found.href }] : []; }
    return !dsd && DSD_ONLY_LINKS.has(link.href) ? [] : [link];
  });
}

/**
 * Moved from the original One DSD app on 2026-12-07. It now uses this application's layout, so the page has one
 * header and one footer. The two videos are still served by the original app (lib/equity-toolkit/media.ts).
 */
export default async function EquityInPracticePage() {
  const dsd = currentUnit().id === "dsd";
  const allLinks = [...EQUITY_IN_PRACTICE_EXAMPLES.flatMap(example => example.links), ...EQUITY_IN_PRACTICE_POLICY_LINKS];
  const library = await publishedLibraryLinks(allLinks.flatMap(link => /^\/library\/([a-z0-9-]+)$/.exec(link.href)?.[1] ?? []));
  return <div className="shell">
    <p className="crumbs"><Link href="/learn">Learn</Link> › People, Access and Culture in Practice</p>

    <h1>From shared purpose to everyday work</h1>
    {dsd ? <>
      <p className="reading">What changes for a person when a team makes a different decision? Follow a disability services example from the first question to the support someone receives.</p>
      <p className="reading">As you read, consider which of the six Aging and Disability Services Administration goals connect with your work.</p>
    </> : <>
      <p className="reading">The Equity Outcome Map describes what the Department of Human Services wants to change for people.</p>
      <p className="reading">Examples from the Disability Services Division show how a team might use the map. Which decision most closely resembles one you face?</p>
    </>}

    <p className="reading"><Link href="/learn/equity-in-practice/course">The Equity in Practice course</Link> starts with the Equity Policy and the Equity Analysis Toolkit. You can then explore each of the six goals.</p>

    <section id="understand-the-map" className="media-panel" aria-labelledby="map-title">

      <h2 id="map-title">Equity Outcome Map</h2>
      <p>Explore the shared direction for equity work across the Department of Human Services, the intended outcomes, and why everyday decisions matter.</p>
      <EquityVideo video={EQUITY_VIDEOS.outcomeMap} />
      <p><a href="#put-it-into-practice">Continue to the Disability Services Division example</a></p>
    </section>
    <section id="put-it-into-practice" className="media-panel" aria-labelledby="practice-title">

      <h2 id="practice-title">{EQUITY_VIDEOS.dsdExample.title}</h2>
      <p>Follow four situations in Disability Services Division work. See how the six Aging and Disability Services Administration goals, policy, learning, and practical tools can help a team examine a decision and its effects.</p>
      <EquityVideo video={EQUITY_VIDEOS.dsdExample} />
    </section>
    <ResourceDownloads slug="equity-in-practice" title="People, Access and Culture in Practice" noun="page" download="/api/downloads/page?path=%2Flearn%2Fequity-in-practice" share="/learn/equity-in-practice" />
    <p className="notice">The map describes what DHS hopes to achieve. The six goals belong to the Aging and Disability Services Administration. If you work elsewhere, you can adapt the DSD examples to the goals in your area.</p>

    <section className="toolkit-section" aria-labelledby="examples-title">

      <h2 id="examples-title">Choose the example that connects with your work</h2>
      <p className="reading">What would you want to ask someone who has lived through a similar situation?</p>
      <div className="practice-examples">{EQUITY_IN_PRACTICE_EXAMPLES.map(example => <section key={example.id} id={example.id}>
        <h3>{example.title}</h3>
        <p>{example.situation}</p>
        <p>{example.action}</p>
        <p><strong>ADSA goals:</strong> {example.goals}</p>
        <ul className="practice-links">{usableLinks(example.links, library, dsd).map(link => <li key={link.href}><Link href={link.href}>{link.title}</Link><span>{link.use}</span></li>)}</ul>
        <p className="meta">{example.evidence}</p>
      </section>)}</div>
    </section>

    <section className="toolkit-section" aria-labelledby="policy-title">
      <h2 id="policy-title">When the question involves policy or legislation</h2>
      <p className="reading">Distinguish a proposed change, enacted law, and current guidance. Clarify who could be affected and which choices remain open. Separate the source policy or legislation from analysis, learning, and recommendations.</p>
      <ul className="practice-links">{usableLinks(EQUITY_IN_PRACTICE_POLICY_LINKS, library, dsd).map(link => <li key={link.href}><Link href={link.href}>{link.title}</Link><span>{link.use}</span></li>)}</ul>
    </section>

    <section className="toolkit-section" aria-labelledby="next-title">
      <h2 id="next-title">Start with one useful next step</h2>
      <p className="reading">Choose a decision or piece of work. Name a barrier worth examining, involve relevant perspectives, and use one resource to develop a possible improvement. Ask what would tell you whether it helped, for whom, and what still needs attention.</p>
      <p className="reading">Directors, managers, supervisors, and staff contribute through their responsibilities, knowledge, and relationships. These resources support preparation and learning; decisions remain with the people or areas responsible.</p>
      <p><Link href="/learn/equity-toolkit/goals">{dsd ? "Explore the six Aging and Disability Services Administration goals" : "Explore ADSA’s six equity goals"}</Link> · <Link href="/learn/equity-toolkit">Equity Analysis Toolkit</Link></p>
    </section>
  </div>;
}
