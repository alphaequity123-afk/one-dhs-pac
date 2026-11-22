import Link from "next/link";
import { practiceHome, practiceSources } from "@/lib/leadership/practice";
import { pageHref } from "@/lib/leadership/program";
import { currentUnit } from "@/lib/unit";

export const metadata = { title: "Research for leadership practice" };
export default function Research() {
  return <article className="leadership-section article-layout">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/learn">Learn</Link> › <Link href="/learn/leadership">{`${currentUnit().short} Leadership`}</Link> › Research</nav>
    <h1>Research for leadership practice</h1><p className="learning-lede">These studies and guides informed the simulations, the reflection questions and the way learners test a change. Each entry explains where the evidence came from and how far it travels.</p>
    <p><Link href={pageHref("research")}>Read the ten studies and reports in the leadership program</Link> or <Link href={practiceHome}>choose a simulation</Link>.</p>
    {practiceSources.map(s => <section key={s.id} id={s.id}>
      <h2>{s.title}</h2><p>{s.finding}</p><p><strong>Scope. </strong>{s.limit}</p><p><strong>In this program. </strong>{s.application}</p>
      <a href={s.url}>Read the source<span className="sr-only"> for {s.title}</span></a>
    </section>)}
  </article>;
}
