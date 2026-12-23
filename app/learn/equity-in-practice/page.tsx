import Link from "next/link";
import { currentUnit, unitId } from "@/lib/unit";
import { EQUITY_VIDEOS } from "@/lib/equity-toolkit/media";
import { DSD_ONLY_LINKS, EQUITY_IN_PRACTICE_EXAMPLES, EQUITY_IN_PRACTICE_POLICY_LINKS, type LearnPageLink } from "@/lib/equity-toolkit/in-practice";
import { publishedLibraryLinks, type LibraryLink } from "@/lib/equity-toolkit/library-links";
import { ExplainerWords } from "@/components/explainer-words";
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
    <p className="eyebrow">People, Access and Culture</p>
    <h1>From shared purpose to everyday work</h1>
    {dsd ? <>
      <p className="reading">Begin with the Equity Outcome Map. Then follow examples from disability services to see how people, decisions, and practical resources connect.</p>
      <p className="reading">Use the DSD examples to connect the six Aging and Disability Services Administration goals with your responsibilities, relevant learning, and the resources already available here.</p>
    </> : <>
      <p className="reading">Begin with the Equity Outcome Map, the shared direction for equity work across the Department of Human Services. Then follow an example from the Disability Services Division to see how people, decisions, and practical resources connect.</p>
      <p className="reading">The examples come from one division. Adapt them to your own responsibilities and the goals that apply to your area.</p>
    </>}

    {unitId() === "dsd" ? <p className="reading"><Link href="/learn/equity-in-practice/course">Take the Equity in Practice e-learning course</Link>: a foundation module on the Equity Policy and the Equity Analysis Toolkit, then one module for each of the six goals.</p> : null}

    <section id="understand-the-map" className="media-panel" aria-labelledby="map-title">
      <p className="eyebrow">Part one · Understand the map</p>
      <h2 id="map-title">Equity Outcome Map</h2>
      <p>Explore the shared direction for equity work across the Department of Human Services, the intended outcomes, and why everyday decisions matter.</p>
      <ExplainerWords id="outcome-map" title="Equity Outcome Map" />
      <p><a href="#put-it-into-practice">Continue to the Disability Services Division example</a></p>
    </section>
    <section id="put-it-into-practice" className="media-panel" aria-labelledby="practice-title">
      <p className="eyebrow">Part two · Put it into practice</p>
      <h2 id="practice-title">{EQUITY_VIDEOS.dsdExample.title}</h2>
      <p>Follow four situations in Disability Services Division work. See how the six Aging and Disability Services Administration goals, policy, learning, and practical tools can help a team examine a decision and its effects.</p>
      <ExplainerWords id="practice-example" title="four situations in Disability Services Division work" />
    </section>
    <ResourceDownloads slug="equity-in-practice" title="People, Access and Culture in Practice" noun="page" download="/api/downloads/page?path=%2Flearn%2Fequity-in-practice" share="/learn/equity-in-practice" />
    <p className="notice">The Outcome Map describes intended outcomes. The six implementation goals belong to the Aging and Disability Services Administration. The Disability Services Division situations are illustrative examples that other teams can adapt to their responsibilities and applicable goals.</p>

    <section className="toolkit-section" aria-labelledby="examples-title">
      <p className="eyebrow">{dsd ? "Bring the learning into your work" : "Examples from the Disability Services Division"}</p>
      <h2 id="examples-title">Choose the example that connects with your work</h2>
      <p className="reading">The links below open existing guidance, learning, and practical tools. Begin with a real question, use the resources that fit, and involve the people whose experience can help.</p>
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
