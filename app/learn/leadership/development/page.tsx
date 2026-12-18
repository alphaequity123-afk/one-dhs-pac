import { AnalysisWorkLinks } from "@/components/analysis-work-links";
import Link from "next/link";
import Image from "next/image";
import { MODULES, moduleHref } from "@/lib/leadership/development/modules";
import { PROGRAM_GUIDANCE, PROGRAM_ROOT, PROGRAM_TITLE, RESPONSIBILITIES, STAGES } from "@/lib/leadership/development/framework";
import { currentUnit } from "@/lib/unit";
import { AskForm } from "@/components/ask-form";

export const metadata = { title: PROGRAM_TITLE };
export default function DevelopmentHome() {
  return <>
    <nav aria-label="Breadcrumb" className="crumbs"><Link href="/learn/leadership">{currentUnit().short} Leadership</Link> › Development program</nav>
    <header className="development-hero development-intro"><div><h1>{PROGRAM_TITLE}</h1>
      <p>Imagine offering a new assignment to everyone on your team. Who could actually take it on? Whose workload would you need to adjust?</p>
      <p>You can practice decisions like this here. Try a conversation, consider how colleagues with different experiences might hear it and decide what you could change together.</p>
      <div className="development-actions"><Link className="button" href={moduleHref(MODULES[0].id)}>Begin the sequence</Link><Link href={`${PROGRAM_ROOT}/framework`}>Explore cultural perspectives</Link><Link href={`${PROGRAM_ROOT}/facilitate`}>Run the program with a team</Link></div>
      </div><figure className="development-intro-image"><Image src="/images/leadership-development/leadership-working-session.png" alt="Four colleagues, two seated and two standing, consider a decision together at a computer while one colleague explains a point on the screen." width={1536} height={1024} priority sizes="(max-width:760px) 94vw, 540px"/></figure>
    </header>
    <AnalysisWorkLinks context="implementation" /><section><h2>Where would you like to begin?</h2><p>{PROGRAM_GUIDANCE.sequence}</p><p>{PROGRAM_GUIDANCE.pace}</p>
      <div className="development-grid">{RESPONSIBILITIES.map(r => <article className="development-card" key={r.id}><h3>{r.title}</h3><p>{r.task}</p></article>)}</div>
    </section>
    <section aria-labelledby="sequence-title"><h2 id="sequence-title">Choose a leadership decision</h2><p>The six stages move from conversations with colleagues to changes across programs.</p>
      {STAGES.map((stage, i) => <section key={stage.id} className="development-stage" id={stage.id}><h3>{i + 1}. {stage.title}</h3><p>{stage.purpose}</p>
        <ol>{MODULES.filter(m => m.stage === stage.id).map(m => <li key={m.id}><Link href={moduleHref(m.id)}>{m.title}</Link><p>{m.objective}</p></li>)}</ol>
        <p className="development-check">{stage.checkpoint}</p></section>)}
    </section>
    <section><h2>Racism and anti-racism in practice</h2><p>Explore how racism shapes workplace and service decisions, and practice ways to respond and change the conditions people experience.</p><Link href="/learn/racism-and-antiracism">Explore the One DSD collection</Link></section>
    <section><h2>Explore communication and community values</h2><p>How do workplace expectations shape whose concerns are heard? <Link href={`${PROGRAM_ROOT}/communication`}>Explore the collection</Link>, including <Link href={`${PROGRAM_ROOT}/tone-policing`}>tone policing</Link>.</p></section>
    <section><h2>Who can help you see what changed?</h2><p>{PROGRAM_GUIDANCE.partnership}</p><p>{PROGRAM_GUIDANCE.evidence}</p><p>{PROGRAM_GUIDANCE.privacy}</p></section>
    <section><h2>Continue with Ask</h2><p>What would you like to talk through before your next meeting? You can try out a response here.</p><AskForm compact leadershipModule="purpose-and-power" /></section>
  </>;
}
