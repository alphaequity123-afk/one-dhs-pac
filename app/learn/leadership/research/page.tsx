import Link from "next/link";
import { practiceHome, practiceSources } from "@/lib/leadership/practice";
import { pageHref } from "@/lib/leadership/program";
import { byUnit, currentUnit } from "@/lib/unit";

export const metadata = { title: byUnit({ dhs: "Research for leadership practice", dsd: "Research and guidance for leadership practice" }) };
export default function Research() {
  return <article className="leadership-section article-layout">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/learn">Learn</Link> › <Link href="/learn/leadership">{`${currentUnit().short} Leadership`}</Link> › Research</nav>
    {byUnit({
      dhs: <><h1>Research for leadership practice</h1><p className="learning-lede">Which findings might help with a decision your team is facing? Each entry explains where the evidence came from and what it can tell you.</p></>,
      dsd: <><h1>Research and guidance for leadership practice</h1><p className="learning-lede">As you read, think about the people and setting in each study. What seems familiar? Which responsibilities would you need to confirm in your own setting?</p></>,
    })}
    <p><Link href={pageHref("research")}>Read the ten studies and reports in the leadership program</Link> or <Link href={practiceHome}>choose a simulation</Link>.</p>
    {practiceSources.map(s => <section key={s.id} id={s.id}>
      <h2>{s.title}</h2><p>{s.finding}</p><p><strong>Scope. </strong>{s.limit}</p><p><strong>In this program. </strong>{s.application}</p>
      <a href={s.url}>Read the source<span className="sr-only"> for {s.title}</span></a>
    </section>)}
  </article>;
}
