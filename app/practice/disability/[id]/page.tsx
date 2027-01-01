import councilExamples from "@/data/program/council-practice.json";
import Link from "next/link";
import { ResourceDownloads } from "@/components/resource-downloads";
import { notFound } from "next/navigation";
import { practiceSubjects, teachingFor } from "@/lib/learning/teaching";
import { guides } from "@/lib/dsd-practice/guides";
import { sources } from "@/lib/dsd-practice/sources";
import { DsdScenario } from "@/components/dsd-scenario";
import { currentUnit } from "@/lib/unit";
import "../practice.css";
export async function generateMetadata({ params }: { params: Promise<{id: string}> }) { const {id}=await params; return { title: guides.find(g => g.id === id)?.title || "Disability practice guide" }; }
export default async function GuidePage({ params }: { params: Promise<{id: string}> }) {
  const {id} = await params; const guide = guides.find(g => g.id === id); if (!guide) notFound();
  const topic=teachingFor(practiceSubjects[id]);
  return <div className="shell dsd-practice article-layout rise">
    <p className="crumbs"><Link href="/practice/disability">Disability services in practice</Link> › {guide.title}</p>
    <h1>{guide.title}</h1>
    <p className="guide-lede">{topic?.meaning ?? guide.summary}</p>
    <p className="guide-for">For {guide.roles.toLowerCase()} · Illustrative practice</p>

    <section className="guide-act reading" aria-labelledby="act-understand">
      <p className="act-step">Step 1 — Understand</p>
      <h2 id="act-understand">Why it matters</h2>
      {topic && <p>{guide.summary}</p>}
      <p>{guide.principle}</p>
    </section>

    <section className="guide-act" aria-labelledby="act-practice">
      <p className="act-step">Step 2 — Work it through</p>
      <h2 id="act-practice" className="act-heading">Try it on a situation</h2>
      <DsdScenario guide={guide} />
    </section>

    <section className="guide-act reading" aria-labelledby="act-take">
      <p className="act-step">Step 3 — Take it with you</p>
      <h2 id="act-take">Apply it in your work</h2>
      <ol>{guide.actions.map(action => <li key={action}>{action}</li>)}</ol>
      <p><a href="/disability-courses/index.html">Explore all 32 disability practice courses</a></p><details id="council-practice"><summary>Apply this with Minnesota Council on Disability resources</summary><p>Choose a situation. Each example connects a Council source to an action and a follow-up question.</p><ul>{councilExamples.filter(x=>x.guides.includes(guide.id)).map(x=><li key={x.id}><a href={"/work/equity-data?source="+x.id+"#agency-metric-"+x.id}>{x.title}</a> · <a href={"/disability-courses/index.html?course="+x.id}>Take the course<span className="sr-only"> · {x.title}</span></a></li>)}</ul></details>
      <h3>Sources and further support</h3>
      <p>These sources support the guidance. The situation and suggested next steps were written for learning in {currentUnit().short}.</p>
      <ul className="list">{guide.sources.map(id => <li key={id}><a href={sources[id].url}>{sources[id].title}</a><p>{sources[id].use}</p></li>)}</ul>
      <ResourceDownloads slug={`dsd-practice-${guide.id}`} title={guide.title} noun="practice guide" share={`/practice/disability/${guide.id}`} />
    </section>

    <p className="guide-onward"><Link href="/practice/disability">Explore another situation</Link> · <Link href="/learn">Continue learning</Link></p>
  </div>;
}
