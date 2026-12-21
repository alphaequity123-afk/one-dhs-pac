import Link from "next/link";
import { PageBand } from "@/components/page-band";
import {
  LEADING_FOR_EQUITY_MORE,
  LEADING_FOR_EQUITY_PRIVACY,
  LEADING_FOR_EQUITY_SECTIONS,
} from "@/lib/leadership/leading-for-equity";

export const metadata = {
  title: "Leading for equity",
  description: "For the harder parts of leading: pushback, uncomfortable data, blind spots, repair and leading other leaders. Open to anyone who leads.",
};

/**
 * Leading for equity: a space beside the shared core for the harder parts of leading. Named for its purpose, open to
 * anyone who leads, and nothing is locked (owner intent accepted 2026-12-21). Voluntary and encouraging, never a
 * requirement or an assessment (owner tone directive, 2026-12-21). Content lives in lib/leadership/leading-for-equity.ts
 * and only links to material that already exists.
 */
export default function LeadingForEquity() {
  return <div className="leadership-focus lfe">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/learn/leadership">Leadership</Link> › Leading for equity</nav>
    <PageBand title="Leading for equity" lead="For the harder parts of leading, and open to anyone who leads." />

    <section className="lfe-welcome" aria-labelledby="lfe-who-title">
      <div className="lfe-welcome-text">
        <h2 id="lfe-who-title">If it fits, it’s for you</h2>
        <p>Most of what this application offers is shared by everyone. This space gathers the parts of leading that are harder to be candid about: when people push back, when the data is uncomfortable, what you may not be seeing, and how to repair trust when something goes wrong.</p>
        <p>It’s for anyone who leads a team, a meeting, a project or other leaders, with or without the title. Leadership can begin before a formal role. Nothing here is locked, and you don’t need a key. These are invitations, not assignments or assessments: come whenever it helps, take what’s useful and leave the rest.</p>
        <p className="lfe-privacy">{LEADING_FOR_EQUITY_PRIVACY}</p>
      </div>
      <figure className="lfe-venn">
        <svg viewBox="0 0 640 360" role="img" aria-labelledby="lfe-venn-caption" focusable="false">
          <circle className="lfe-venn-core" cx="250" cy="180" r="165" />
          <circle className="lfe-venn-lead" cx="468" cy="180" r="128" />
          <text x="200" y="166" textAnchor="middle" className="lfe-venn-title">For everyone</text>
          <text x="200" y="198" textAnchor="middle">Styles, courses,</text>
          <text x="200" y="224" textAnchor="middle">practice, team kits</text>
          <text x="500" y="166" textAnchor="middle" className="lfe-venn-title">Leading</text>
          <text x="500" y="192" textAnchor="middle" className="lfe-venn-title">for equity</text>
          <text x="500" y="224" textAnchor="middle">The harder parts</text>
        </svg>
        <figcaption id="lfe-venn-caption">One large shared core for everyone. Leading for equity overlaps it, with an open edge: anyone who leads can step in, and nothing is locked.</figcaption>
      </figure>
    </section>

    <nav className="lfe-contents" aria-label="On this page">
      <ul>{LEADING_FOR_EQUITY_SECTIONS.map(section => <li key={section.id}><a href={`#${section.id}`}>{section.title}</a></li>)}</ul>
    </nav>

    <div className="leadership-library lfe-sections">
      {LEADING_FOR_EQUITY_SECTIONS.map(section => <section key={section.id} id={section.id} className="leadership-card" aria-labelledby={`${section.id}-title`}>
        <h2 id={`${section.id}-title`}>{section.title}</h2>
        <p>{section.intro}</p>
        <ul className="lfe-links">{section.links.map(link => <li key={link.href}>
          <span className="lfe-kind">{link.kind}</span>
          <Link href={link.href}>{link.title}</Link>
          <p>{link.text}</p>
        </li>)}</ul>
      </section>)}
    </div>

    <nav className="leadership-more-row" aria-labelledby="lfe-more-title">
      <h2 id="lfe-more-title">Everything else is open too</h2>
      <ul>{LEADING_FOR_EQUITY_MORE.map(item => <li key={item.href}><Link href={item.href}>{item.title}</Link></li>)}</ul>
    </nav>
  </div>;
}
