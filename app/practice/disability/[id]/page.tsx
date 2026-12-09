import Link from "next/link";
import { ResourceDownloads } from "@/components/resource-downloads";
import { notFound } from "next/navigation";
import { guides } from "@/lib/dsd-practice/guides";
import { sources } from "@/lib/dsd-practice/sources";
import { DsdScenario } from "@/components/dsd-scenario";
import "../practice.css";
export async function generateMetadata({ params }: { params: Promise<{id: string}> }) { const {id}=await params; return { title: guides.find(g => g.id === id)?.title || "Disability practice guide" }; }
export default async function GuidePage({ params }: { params: Promise<{id: string}> }) {
  const {id} = await params; const guide = guides.find(g => g.id === id); if (!guide) notFound();
  return <div className="shell dsd-practice article-layout surface-sheet">
    <p className="crumbs"><Link href="/practice/disability">Disability services in practice</Link> › {guide.title}</p>
    <h1>{guide.title}</h1>
    <p className="guide-lede">{guide.summary}</p>
    <p className="guide-for">For {guide.roles.toLowerCase()} · Illustrative practice</p>

    <section className="guide-act reading" aria-labelledby="act-understand">
      <p className="act-step">Step 1 — Understand</p>
      <h2 id="act-understand">Why it matters</h2>
      <p>{guide.principle}</p>
      <h3>Put it into practice</h3>
      <ol>{guide.actions.map(action => <li key={action}>{action}</li>)}</ol>
    </section>

    <section className="guide-act" aria-labelledby="act-practise">
      <p className="act-step">Step 2 — Work it through</p>
      <h2 id="act-practise" className="act-heading">Try it on a situation</h2>
      <DsdScenario guide={guide} />
    </section>

    <section className="guide-act reading guide-aside surface-sheet" aria-labelledby="act-take">
      <p className="act-step">Step 3 — Take it with you</p>
      <h2 id="act-take">Sources and further support</h2>
      <p>These sources support the guidance. The situation and suggested next steps were written for learning in One DSD.</p>
      <ul className="list">{guide.sources.map(id => <li key={id}><a href={sources[id].url}>{sources[id].title}</a><p>{sources[id].use}</p></li>)}</ul>
      <p className="meta">Confirm current procedures with the responsible authority when acting on a specific case or employment decision.</p>
      <ResourceDownloads slug={`dsd-practice-${guide.id}`} title={guide.title} noun="practice guide" share={`/practice/disability/${guide.id}`} />
    </section>

    <p className="guide-onward"><Link href="/practice/disability">Explore another situation</Link> · <Link href="/learn">Continue learning</Link></p>
  </div>;
}
