import Link from "next/link";
import { MODULES, moduleHref } from "@/lib/leadership/development/modules";
import { ORIENTATIONS, PROGRAM_ROOT, SOURCES } from "@/lib/leadership/development/framework";
import { AskForm } from "@/components/ask-form";
export const metadata = { title: "Intercultural development and leadership: the crosswalk" };
export default function FrameworkPage() {
  return <><nav className="crumbs" aria-label="Breadcrumb"><Link href={PROGRAM_ROOT}>Inclusive leadership in practice</Link> › Intercultural crosswalk</nav>
    <header className="development-hero"><h1>Intercultural development belongs in every leadership decision</h1><p>When everyone receives the same invitation, who actually has time to take part? Try looking at a familiar decision from several points of view.</p></header>
    <section className="development-reading"><h2>What the framework contributes</h2><p>The Intercultural Development Inventory (IDI) uses the Intercultural Development Continuum to describe approaches to cultural similarities and differences. The cases here show how those approaches can inform leadership decisions.</p><p>Your IDI results, debrief and development plan are yours to reflect on privately. These examples help you explore the framework. They can’t tell you anyone’s orientation.</p></section>
    <section><h2>Five orientations, questions for practice</h2>{ORIENTATIONS.map(o => <article key={o.id} className="development-stage" id={o.id}><h3>{o.name}</h3><p>{o.meaning}</p><p>{o.question}</p><p>{o.practice}</p></article>)}</section>
    <section><h2>Try a decision</h2><p>Choose a situation close to your work. You can compare responses, try one out and use Ask to talk through your reasoning.</p><p>In the assignment example, what could the supervisor change about the invitation or the time people get to prepare?</p><div className="development-grid">{MODULES.map(m => <article key={m.id} className="development-card"><h3><Link href={moduleHref(m.id)}>{m.title}</Link></h3><p>{m.objective}</p><p><Link href={`${moduleHref(m.id)}#work-tool`}>{m.tool.title}</Link></p><p>{m.review}</p></article>)}</div></section>
    <section><h2>Sources and scope</h2><ul>{SOURCES.map(s => <li key={s.id}><a href={s.url}>{s.title}</a><p>{s.use}</p></li>)}</ul><p>The cases are fictional. When you apply an idea at work, consider who can make the decision and what support is needed. Return to the people affected to learn what changed.</p></section>
    <section><h2>Ask about the framework</h2><AskForm compact leadershipModule="orientations-in-decisions"/></section>
  </>;
}
