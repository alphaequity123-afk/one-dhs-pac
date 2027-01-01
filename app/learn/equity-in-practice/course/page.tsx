import { bridges } from "@/lib/elearning/goal-bridges";
import { unitId } from "@/lib/unit";
import Link from "next/link";
import { EQUITY_IN_PRACTICE_COURSE as course } from "@/lib/elearning/guided-equity";
import "@/components/elearning/elearning.css";

export const metadata = { title: course.title, description: course.summary };

/** Course overview in the shape of the app's e-learning courses: introduction, what to put to use, and a numbered outline. */
export default function EquityInPracticeCourse() {
  const dsd=unitId()==="dsd";
  const total = course.modules.reduce((sum, m) => sum + m.minutes, 0);
  const first = course.modules[0];
  return <div className="pi-course">
    <Link className="pi-back" href="/learn">Learn</Link>
    <p className="pi-eyebrow">{course.eyebrow}</p>
    <h1>{course.title}</h1>
    <p className="pi-lede">{dsd ? "Choose a question from your work. Each course explains the goal, shows it in a disability services example and offers practical ways to apply it in your work or with your team." : course.summary}</p>
    <p className="pi-meta">About {total} minutes across {course.modules.length} lessons · {dsd ? "Explore in any order" : "Start with the foundation module"} · Voluntary learning</p>
    <Link className="pi-start" href={`${course.basePath}/${first.id}`}>{dsd ? "Explore the foundation" : "Start learning"}</Link>
    <div className="pi-band" aria-hidden="true" />
    {dsd ? <details className="pi-use" aria-labelledby="use-title">
      <summary id="use-title">Put this learning to use</summary>
      <p>{course.putToUse}</p>
      <div className="pi-cols">
        <div><h3>What you’ll be able to do</h3><ul>{course.outcomes.map(o => <li key={o}>{o}</li>)}</ul></div>
        <div><h3>What you’ll practice and prepare</h3><ul>{course.practice.map(p => <li key={p}>{p}</li>)}</ul></div>
      </div>
    </details> : <section className="pi-use" aria-labelledby="use-title">
      <h2 id="use-title">Put this learning to use</h2>
      <p>{course.putToUse}</p>
      <div className="pi-cols">
        <div><h3>What you’ll be able to do</h3><ul>{course.outcomes.map(o => <li key={o}>{o}</li>)}</ul></div>
        <div><h3>What you’ll practice and prepare</h3><ul>{course.practice.map(p => <li key={p}>{p}</li>)}</ul></div>
      </div>
    </section>}
    <section aria-labelledby="outline-title">
      <h2 id="outline-title">Course outline</h2>
      <ol className="pi-outline">{course.modules.map((m, i) => <li key={m.id}>
        <span className="num" aria-hidden="true">{String(i).padStart(2, "0")}</span>
        <div><h3><Link href={`${course.basePath}/${m.id}`}>{m.label}: {m.title}</Link></h3><p>{dsd ? bridges[i]?.[0] : m.summary}</p></div>
        <span className="min">{m.minutes} minutes</span>
      </li>)}</ol>
    </section>
    <details className="pi-details">
      <summary>Sources and further reading</summary>
      <ul>{course.sources.map(s => <li key={s.href}><a href={s.href}>{s.label}</a></li>)}</ul>
    </details>
  </div>;
}
