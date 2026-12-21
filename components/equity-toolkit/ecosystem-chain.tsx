import Link from "next/link";
import { DSD_PARTS, ECOSYSTEM_GOALS, ECOSYSTEM_SOURCE, EQUITY_CHAIN, GUIDING_PRINCIPLES, SUGGESTED_CONNECTION, THEORY_OF_CHANGE } from "@/lib/equity-toolkit/ecosystem";

/**
 * The equity chain, in the owner's order (AGENTS.md): DHS Equity Policy → Equity Analysis Toolkit → National CLAS
 * Standards → DHS equity ecosystem goals → ADSA's six implementation goals → Disability Services Division.
 * Shown as a foundation people can build on, not as a chain of command.
 */
export function EquityChain({ links = true }: { links?: boolean }) {
  return <ol className="equity-chain">
    {EQUITY_CHAIN.map(item => <li key={item.id} data-chain={item.id}>
      <strong>{links && item.href ? <Link href={item.href}>{item.title}</Link> : item.title}</strong>
      <span className="meta"> {item.lead}</span>
    </li>)}
  </ol>;
}

/**
 * "Where these goals sit" on the six goals page: the chain, the DHS equity ecosystem in the owner's words and, on
 * One DSD, how the division carries it. Closed until someone opens it. Links from the ecosystem to the ADSA goals
 * are the application's suggestions (basis "inferred" in data/equity-toolkit/ecosystem.json) and say so.
 */
export function WhereGoalsSit({ dsd }: { dsd: boolean }) {
  return <details className="where-goals-sit">
    <summary>Where these goals sit</summary>
    <p>These six goals are one part of a larger picture. The DHS Equity Policy sets the agency’s commitment, and each layer below it carries that commitment a little closer to everyday work. Here is how the pieces fit, from the agency to the division.</p>
    <EquityChain />
    <details id="dhs-equity-ecosystem">
      <summary>The DHS equity ecosystem</summary>
      <p className="meta">From {ECOSYSTEM_SOURCE}.</p>
      <p><strong>If</strong> {THEORY_OF_CHANGE.if}, <strong>then</strong>:</p>
      <ul>{THEORY_OF_CHANGE.then.map(t => <li key={t.id}>{t.ownerWording}</li>)}</ul>
      <h3>Four outcome areas</h3>
      {ECOSYSTEM_GOALS.map(goal => <div key={goal.id} className="ecosystem-goal" data-ecosystem-goal={goal.id}>
        <h4>{goal.title}</h4>
        <ul>{goal.desiredOutcomes.map(o => <li key={o}>{o}</li>)}</ul>
        <p className="meta">Connects to the ADSA {goal.adsaGoals.length > 1 ? "goals" : "goal"} {goal.adsaGoals.map(a => a.title).join(", ")}{goal.adsaGoals.some(a => a.basis !== "stated") ? ` (${SUGGESTED_CONNECTION}: the outcome map itself does not mention ADSA, so this link is the application’s suggestion, not a DHS statement)` : ""}.</p>
      </div>)}
      <h3>Six guiding principles</h3>
      <ul>{GUIDING_PRINCIPLES.map(p => <li key={p}>{p}</li>)}</ul>
    </details>
    {dsd ? <details id="dsd-deia-parts">
      <summary>How the Disability Services Division carries it</summary>
      <p className="meta">The eight parts of the DEIA program, from the DSD DEIA Ecosystem Process Map.</p>
      <ol>{DSD_PARTS.items.map(part => <li key={part.id}><strong>{part.title}.</strong> {part.ownerWording}</li>)}</ol>
    </details> : null}
    <p><Link href="/work#start-decision">Find a starting point in the Toolkit for a decision you are working on</Link></p>
  </details>;
}
