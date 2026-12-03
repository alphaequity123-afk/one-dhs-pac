import Link from "next/link";
import { PageBand } from "@/components/page-band";
import { AT_A_GLANCE, CHECKED_ON, GROUPS, type AgencyEntry } from "@/lib/agency-updates";

export const metadata = { title: "DHS news and health care providers" };

function Original({ entry }: { entry: AgencyEntry }) {
  return <p className="meta"><a href={entry.url} target="_blank" rel="noopener noreferrer">Visit the original page on {entry.source} (opens a new tab)</a></p>;
}

/** Agency news and MHCP provider pages, refactored into the application's style, each linked to its original. */
export default function DhsUpdatesPage() {
  return <div className="shell">
    <PageBand title="DHS news and health care providers" lead="What is changing across the agency, and how Medical Assistance works with each kind of provider." image="/images/home/people-access-culture-hero.webp">
      <p className="reading">These summaries draw on the DHS website and public reporting, checked on {CHECKED_ON}. Program rules, figures and funding decisions change often, so use the original page for anything you act on.</p>
    </PageBand>
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> › DHS news and health care providers</nav>
    <section aria-labelledby="glance">
      <h2 id="glance">At a glance</h2>
      <ul className="cards">{AT_A_GLANCE.map(e => <li className="card" key={e.title}><h3>{e.title}</h3><p>{e.summary}</p><Original entry={e} /></li>)}</ul>
    </section>
    <p className="reading">Jump to <a href="#news">news and agency updates</a> or <a href="#providers">health care providers</a>.</p>
    {GROUPS.map(g => <section key={g.id} aria-labelledby={g.id}>
      <h2 id={g.id}>{g.title}</h2>
      <p className="reading">{g.intro}</p>
      <ul className="cards">{g.entries.map(e => <li className="card" key={e.title}><h3>{e.title}</h3><p>{e.summary}</p><Original entry={e} /></li>)}</ul>
    </section>)}
    <p className="reading">Looking for learning connected to this work? Explore <Link href="/learn">Learn</Link> or <Link href="/ask">ask a question</Link>.</p>
  </div>;
}
