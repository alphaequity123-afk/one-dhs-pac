import Link from "next/link";
import { PageBand } from "@/components/page-band";
import { CHANNELS, FAQS, INTRO, MORE_INFO, MORE_UPDATES, ORIGINAL, QUESTIONS, REPORT, STAY_INFORMED } from "@/lib/program-integrity";

export const metadata = { title: "Program integrity" };

/** The county and Tribal Program Integrity resource from MinnesotaPartnerLink, refactored into the application's style. */
export default function ProgramIntegrityPage() {
  return <div className="shell">
    <PageBand title={INTRO.title} lead={INTRO.lead}>
      <p className="reading">{INTRO.context}</p>
    </PageBand>
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> › Program integrity</nav>
    <section aria-labelledby="report">
      <h2 id="report">{REPORT.title}</h2>
      {REPORT.body.map(p => <p className="reading" key={p}>{p}</p>)}
      <ul className="cards">{CHANNELS.map(c => <li className="card" key={c.title}>
        <h3>{c.title}</h3>
        <p>{c.intro}</p>
        <ul>{c.contacts.map(k => <li key={k.value}>{k.label}: {k.href ? <a href={k.href}>{k.value}</a> : k.value}</li>)}</ul>
        <ul>{c.links.map(l => <li key={l.href + l.label}><a href={l.href}>{l.label}</a></li>)}</ul>
      </li>)}</ul>
    </section>
    <section aria-labelledby="faqs">
      <h2 id="faqs">Frequently asked questions</h2>
      <p className="reading">Please review these resources before you send a new question.</p>
      {FAQS.map(f => <details key={f.id} id={"faq-" + f.id}>
        <summary>{f.title}</summary>
        {f.body.map(p => <p className="reading" key={p}>{p}</p>)}
        <ul>{f.links.map(l => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}</ul>
      </details>)}
      <p className="reading">For more updates on the department’s program integrity efforts, see <a href={MORE_UPDATES.href}>{MORE_UPDATES.label}</a>.</p>
    </section>
    <section aria-labelledby="questions">
      <h2 id="questions">Ask a question</h2>
      <ul className="cards">{QUESTIONS.map(q => <li className="card" key={q.email}>
        <h3>{q.topic}</h3>
        <p><a href={"mailto:" + q.email}>{q.email}</a></p>
        {q.note ? <p className="meta">{q.note}</p> : null}
      </li>)}</ul>
    </section>
    <section aria-labelledby="more-information">
      <h2 id="more-information">More information</h2>
      <p className="reading">Each agency has a page with more about its program integrity efforts.</p>
      <ul>{MORE_INFO.map(l => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}</ul>
    </section>
    <section aria-labelledby="stay-informed">
      <h2 id="stay-informed">Stay informed</h2>
      <p className="reading">{STAY_INFORMED.body}</p>
      <p className="reading"><a href={STAY_INFORMED.link.href}>{STAY_INFORMED.link.label}</a></p>
    </section>
    <p className="meta">Adapted from <a href={ORIGINAL.href}>{ORIGINAL.label}</a>, a Department of Human Services resource for counties and Tribes. Use the agency pages for anything you act on.</p>
  </div>;
}
