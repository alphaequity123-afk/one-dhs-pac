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
    <p className="eyebrow">People, Access and Culture</p>
    <h1>From shared purpose to everyday work</h1>
    {dsd ? <>
      <p className="reading">Begin with the Equity Outcome Map. Then follow examples from disability services to see how people, decisions, and practical resources connect.</p>
      <p className="reading">Connect a decision to one of the six equity goals. <a href="#quarterly-reporting">See how quarterly reporting works</a>.</p>
    </> : <>
      <p className="reading">Begin with the Equity Outcome Map, the shared direction for equity work across the Department of Human Services. Then follow an example from the Disability Services Division to see how people, decisions, and practical resources connect.</p>
      <p className="reading">The examples come from one division. Adapt them to your own responsibilities and the goals that apply to your area.</p>
    </>}

    <p className="reading"><Link href="/learn/equity-in-practice/course">Take the Equity in Practice e-learning course</Link>: a foundation module on the Equity Policy and the Equity Analysis Toolkit, then one module for each of the six goals.</p>

    <section id="understand-the-map" className="media-panel" aria-labelledby="map-title">
      <p className="eyebrow">Part one · Understand the map</p>
      <h2 id="map-title">Equity Outcome Map</h2>
      <p>Explore the shared direction for equity work across the Department of Human Services, the intended outcomes, and why everyday decisions matter.</p>
      <EquityVideo video={EQUITY_VIDEOS.outcomeMap} />
      <p><a href="#put-it-into-practice">Continue to the Disability Services Division example</a></p>
    </section>
    {dsd && <section className="toolkit-section" id="quarterly-reporting" aria-labelledby="quarterly-heading" tabIndex={-1}>
      <h2 id="quarterly-heading">How quarterly equity reporting works</h2>
      <p>Choose the area that best describes the work. Record it once, even when several goals apply. <Link href="/learn/leadership?full=1#quarterly-update">Draft a quarterly update</Link>.</p>
      <ul>
        <li><Link href="/learn/collections/disability-access">Disability Services and Access</Link> · Did the person receive the support they chose?</li>
        <li><Link href="/minnesota-communities">Culture and Community</Link> · Whose experience changed the decision?</li>
        <li><Link href="/learn/leadership">People and Leadership</Link> · Who gained access to mentoring or advancement?</li>
        <li><Link href="/learn/equity-toolkit/practice">Equity in Practice</Link> · Which policy or process changed, and who benefited?</li>
      </ul>
      <details className="transcript"><summary>Follow a report from frontline staff to division review and back</summary>
        <ol>
          <li><strong>Frontline staff</strong> describe the barrier, action, goal and observed result. Leave out personal and case identifiers. Mark outcomes still to be confirmed.</li>
          <li><strong>Supervisor or program lead</strong> checks the evidence. If someone declined Tuesday, did they decline support or just that time?</li>
          <li><strong>Manager</strong> compares patterns across units. Supervisors and managers can <Link href="/equity-review">use the guided equity review</Link> to examine whether closures vary by disability, race and gender together. Protect small groups from identification.</li>
          <li><strong>DSD deputy director → DSD division director</strong> review division priorities and identify barriers requiring a decision.</li>
          <li><strong>Equity Inclusion Operations Consultant → Aging and Disability Services Administration equity director</strong> summarize progress across the six goals and highlight unresolved disparities.</li>
        </ol>
        <p><strong>Proposed council handoff · pending confirmation</strong> Only approved aggregate findings would go to the Cultural and Ethnic Communities Leadership Council (CECLC).</p>
        <p><strong>Back to staff</strong> Share the decision, who will follow up and when. Offering Friday is an action. Confirming the person received the support on Friday is the outcome.</p>
      </details>
    </section>}
    <section id="put-it-into-practice" className="media-panel" aria-labelledby="practice-title">
      <p className="eyebrow">Part two · Put it into practice</p>
      <h2 id="practice-title">{EQUITY_VIDEOS.dsdExample.title}</h2>
      <p>Follow four situations in Disability Services Division work. See how the six Aging and Disability Services Administration goals, policy, learning, and practical tools can help a team examine a decision and its effects.</p>
      <EquityVideo video={EQUITY_VIDEOS.dsdExample} />
    </section>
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
    <ResourceDownloads slug="equity-in-practice" title="People, Access and Culture in Practice" noun="page" download="/api/downloads/page?path=%2Flearn%2Fequity-in-practice" share="/learn/equity-in-practice" />
  </div>;
}
